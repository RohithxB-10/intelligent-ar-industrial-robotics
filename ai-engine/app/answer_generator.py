
def generate_answer(validation):

    if validation.get("status") != "VERIFIED_DOCUMENTARY_EVIDENCE":
        return (
            "I could not verify an answer from the available ABB "
            "documents. Please check the relevant ABB documentation."
        )

    evidence = validation.get("verified_evidence", [])

    if not evidence:
        return "No verified evidence is available."

    first = evidence[0]

    robot = first.get("robot_variant")
    fact_type = first.get("fact_type")

    # 1. Gearbox location
    if fact_type == "gearbox_location":

        axis = first.get("axis_number")
        location = first.get("location")

        if not axis or not location:
            return "The gearbox location evidence is incomplete."

        answer = (
            f"The Axis {axis} gearbox of the ABB {robot} "
            f"is located in {location}, according to the "
            f"ABB product manual."
        )

    # 2. Axis motion
    elif fact_type == "axis_motion":

        axis = first.get("axis_number")
        motion = first.get("motion_type")
        working_range = first.get("working_range")

        if not axis or not motion or not working_range:
            return "The axis motion evidence is incomplete."

        answer = (
            f"Axis {axis} of the ABB {robot} performs "
            f"{motion} motion, with a working range of "
            f"{working_range}, according to the ABB "
            f"product specification."
        )

    # 3. Payload capacity
    elif fact_type == "payload":

        value = first.get("payload_kg")

        if value is None:
            return "The payload evidence is incomplete."

        answer = (
            f"The ABB {robot} has a handling capacity of "
            f"{value} kg, according to the retrieved ABB "
            f"product specification."
        )

    # 4. Robot reach
    elif fact_type == "reach":

        value = first.get("reach_m")

        if value is None:
            return "The reach evidence is incomplete."

        answer = (
            f"The ABB {robot} has a reach of "
            f"{value} metres, according to the retrieved ABB "
            f"product specification."
        )

    else:
        return "This verified fact type is not supported."

    # 5. Attach source citations
    sources = []
    seen = set()

    for item in evidence:

        key = (
            item.get("document_id"),
            item.get("revision"),
            item.get("pdf_page_number")
        )

        if key in seen:
            continue

        seen.add(key)

        sources.append(
            f"- {item.get('document_name')}\n"
            f"  Document ID: {item.get('document_id')}\n"
            f"  Revision: {item.get('revision')}\n"
            f"  Controller: {item.get('controller_scope')}\n"
            f"  PDF page: {item.get('pdf_page_number')}"
        )

    answer += "\n\nSources:\n" + "\n".join(sources)

    return answer
