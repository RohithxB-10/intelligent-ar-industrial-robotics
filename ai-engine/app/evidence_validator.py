
import re
import unicodedata


EXPECTED_ROBOT_VARIANT = "IRB 2600-20/1.65"

OMNICORE_SPEC_ID = "3HAC085909-001"
PRODUCT_MANUAL_ID = "3HAC035504-001"


# ============================================================
# 1. TEXT NORMALIZATION
# ============================================================

def normalize(text):
    text = unicodedata.normalize("NFKC", str(text or "")).lower()
    return re.sub(r"\s+", " ", text).strip()


# ============================================================
# 2. QUESTION IDENTIFICATION
# ============================================================

def identify_question_type(question):

    q = question.lower()

    if "gearbox" in q and any(
        word in q for word in ["where", "location", "located", "position"]
    ):
        return "gearbox_location"

    if any(word in q for word in [
        "payload",
        "handling capacity",
        "load capacity",
        "maximum load",
        "rated load"
    ]):
        return "payload"

    if any(word in q for word in [
        "reach",
        "maximum distance"
    ]):
        return "reach"

    if re.search(r"\baxis\s*[1-6]\b", q) and any(
        word in q for word in [
            "motion",
            "movement",
            "working range",
            "range of movement",
            "function"
        ]
    ):
        return "axis_motion"

    return None


def extract_axis_number(question):

    match = re.search(
        r"\baxis\s*([1-6])\b",
        question,
        re.IGNORECASE
    )

    return int(match.group(1)) if match else None


# ============================================================
# 3. DOCUMENT SOURCE VALIDATION
# ============================================================

def is_omnicore_source(passage):

    scope = passage.get("controller_scope", [])

    return (
        passage.get("document_id") == OMNICORE_SPEC_ID
        and "OmniCore" in scope
    )


def is_manual_source(passage):

    scope = passage.get("controller_scope", [])

    return (
        passage.get("document_id") == PRODUCT_MANUAL_ID
        and "OmniCore" in scope
    )


# ============================================================
# 4. AXIS MOTION EXTRACTION
# ============================================================

def extract_axis_motion(text, axis_number):

    """
    Extract axis motion only from the standard IRB 2600 table.

    Excludes the separate IRB 2600ID table.
    """

    lines = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    table_start = None

    # Find the standard IRB 2600 table heading.
    for index, line in enumerate(lines):

        if normalize(line) == "irb 2600":

            previous_lines = normalize(
                " ".join(lines[max(0, index - 3):index])
            )

            if "introduction to robot motion" in previous_lines:

                table_start = index
                break

    if table_start is None:
        return None

    # Stop before another robot configuration.
    table_end = len(lines)

    for index in range(table_start + 1, len(lines)):

        current_line = normalize(lines[index])

        if (
            current_line == "irb 2600id"
            or current_line.startswith("limitations for")
        ):

            table_end = index
            break

    table_lines = lines[table_start:table_end]

    for index in range(2, len(table_lines)):

        if not re.fullmatch(str(axis_number), table_lines[index]):
            continue

        motion_match = re.fullmatch(
            r"(Rotation|Arm|Bend|Turn)\s+motion",
            table_lines[index - 1],
            re.IGNORECASE
        )

        if not motion_match:
            continue

        range_match = re.search(
            r"([+-]\s*\d+(?:\.\d+)?)\s*°\s*"
            r"to\s*"
            r"([+-]\s*\d+(?:\.\d+)?)\s*°",
            table_lines[index - 2],
            re.IGNORECASE
        )

        if not range_match:
            continue

        positive = range_match.group(1).replace(" ", "")
        negative = range_match.group(2).replace(" ", "")

        return {
            "motion_type": motion_match.group(1).capitalize(),
            "working_range": f"{positive}° to {negative}°"
        }

    return None


# ============================================================
# 5. PAYLOAD AND REACH EXTRACTION
# ============================================================

def extract_matching_robot_row(text):

    """
    Extract payload and reach from the exact ABB robot variant row.

    Expected ABB table structure:

    Handling capacity (kg) / Reach (m)
    Robot variant

    20/1.65
    IRB 2600-20/1.65
    """

    lines = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    expected_variant = normalize(EXPECTED_ROBOT_VARIANT)

    for index, line in enumerate(lines):

        if normalize(line) != expected_variant:
            continue

        if index == 0:
            continue

        value_match = re.fullmatch(
            r"(\d+(?:\.\d+)?)\s*/\s*(\d+(?:\.\d+)?)",
            lines[index - 1]
        )

        if not value_match:
            continue

        nearby_header = normalize(
            " ".join(lines[max(0, index - 8):index])
        )

        if (
            "handling capacity (kg) / reach (m)" not in nearby_header
            and "handling capacity" not in nearby_header
        ):
            continue

        return {
            "payload_kg": float(value_match.group(1)),
            "reach_m": float(value_match.group(2))
        }

    return None


# ============================================================
# 6. MAIN EVIDENCE VALIDATOR
# ============================================================

def validate_evidence(question, passages):

    question_type = identify_question_type(question)

    if question_type is None:

        return {
            "status": "UNSUPPORTED_QUESTION_TYPE",
            "message": "This question type is not supported.",
            "verified_evidence": [],
            "rejected_passages": []
        }

    verified = []
    rejected = []

    # --------------------------------------------------------
    # A. GEARBOX LOCATION
    # --------------------------------------------------------

    if question_type == "gearbox_location":

        axis_number = extract_axis_number(question)

        if axis_number != 3:

            return {
                "status": "NO_VERIFIED_EVIDENCE",
                "message": (
                    "No verified gearbox location is currently "
                    "available for this axis."
                ),
                "verified_evidence": [],
                "rejected_passages": []
            }

        for passage in passages:

            if not is_manual_source(passage):
                continue

            text = passage.get("text", "")
            lower_text = normalize(text)

            required_phrases = [
                "location of axis 3 gearbox",
                "upper arm rotational center",
                "underneath the motor attachment"
            ]

            if not all(
                phrase in lower_text
                for phrase in required_phrases
            ):
                continue

            verified.append({
                "robot_variant": EXPECTED_ROBOT_VARIANT,
                "fact_type": "gearbox_location",
                "axis_number": 3,
                "location": (
                    "the upper arm rotational center, "
                    "underneath the motor attachment"
                ),
                "document_id": passage.get("document_id"),
                "document_name": passage.get("document_name"),
                "revision": passage.get("revision"),
                "controller_scope": passage.get("controller_scope"),
                "pdf_page_number": passage.get("pdf_page_number"),
                "evidence_text": text
            })

    # --------------------------------------------------------
    # B. AXIS MOTION
    # --------------------------------------------------------

    elif question_type == "axis_motion":

        axis_number = extract_axis_number(question)

        if axis_number is None:

            return {
                "status": "NO_VERIFIED_EVIDENCE",
                "message": "Could not identify the requested axis.",
                "verified_evidence": [],
                "rejected_passages": []
            }

        for passage in passages:

            if not is_omnicore_source(passage):
                continue

            text = passage.get("text", "")

            extracted = extract_axis_motion(
                text,
                axis_number
            )

            if extracted is None:

                rejected.append({
                    "reason": (
                        "Standard IRB 2600 motion table "
                        "evidence not found."
                    ),
                    "document_id": passage.get("document_id"),
                    "pdf_page_number": passage.get("pdf_page_number")
                })

                continue

            verified.append({
                "robot_variant": EXPECTED_ROBOT_VARIANT,
                "fact_type": "axis_motion",
                "axis_number": axis_number,
                "motion_type": extracted["motion_type"],
                "working_range": extracted["working_range"],
                "document_id": passage.get("document_id"),
                "document_name": passage.get("document_name"),
                "revision": passage.get("revision"),
                "controller_scope": passage.get("controller_scope"),
                "pdf_page_number": passage.get("pdf_page_number"),
                "evidence_text": text
            })

    # --------------------------------------------------------
    # C. PAYLOAD AND REACH
    # --------------------------------------------------------

    elif question_type in ["payload", "reach"]:

                # Reject robot-level payload evidence for axis-specific questions.
        if question_type == "payload" and (
            extract_axis_number(question) is not None
            or re.search(r"\baxis[_\s-]*0?[1-6]\b", question, re.IGNORECASE)
        ):
            return {
                "status": "NO_VERIFIED_EVIDENCE",
                "message": (
                    "The ABB documentation verifies the handling capacity "
                    "of the complete robot, not an individual axis."
                ),
                "verified_evidence": [],
                "rejected_passages": []
            }

        for passage in passages:

            if not is_omnicore_source(passage):
                continue

            text = passage.get("text", "")

            row = extract_matching_robot_row(text)

            if row is None:

                rejected.append({
                    "reason": (
                        "Could not verify the exact robot variant "
                        "in the specification table."
                    ),
                    "document_id": passage.get("document_id"),
                    "pdf_page_number": passage.get("pdf_page_number")
                })

                continue

            if question_type == "payload":

                fact = {
                    "fact_type": "payload",
                    "payload_kg": row["payload_kg"]
                }

            else:

                fact = {
                    "fact_type": "reach",
                    "reach_m": row["reach_m"]
                }

            verified.append({
                "robot_variant": EXPECTED_ROBOT_VARIANT,
                **fact,
                "document_id": passage.get("document_id"),
                "document_name": passage.get("document_name"),
                "revision": passage.get("revision"),
                "controller_scope": passage.get("controller_scope"),
                "pdf_page_number": passage.get("pdf_page_number"),
                "evidence_text": text
            })

    # --------------------------------------------------------
    # D. REMOVE DUPLICATE EVIDENCE
    # --------------------------------------------------------

    unique_verified = []
    seen = set()

    for evidence in verified:

        key = (
            evidence.get("fact_type"),
            evidence.get("axis_number"),
            evidence.get("motion_type"),
            evidence.get("working_range"),
            evidence.get("location"),
            evidence.get("payload_kg"),
            evidence.get("reach_m"),
            evidence.get("document_id"),
            evidence.get("pdf_page_number")
        )

        if key not in seen:

            seen.add(key)
            unique_verified.append(evidence)

    # --------------------------------------------------------
    # E. FINAL RESULT
    # --------------------------------------------------------

    if unique_verified:

        status = "VERIFIED_DOCUMENTARY_EVIDENCE"
        message = f"Verified {question_type} evidence found."

    else:

        status = "NO_VERIFIED_EVIDENCE"
        message = (
            "No retrieved passage contained sufficient "
            "verified ABB documentary evidence."
        )

    return {
        "status": status,
        "message": message,
        "verified_evidence": unique_verified,
        "rejected_passages": rejected
    }
