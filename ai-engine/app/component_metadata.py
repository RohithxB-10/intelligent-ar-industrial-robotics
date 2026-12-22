
ROBOT_COMPONENTS = {
    "AXIS_01": {
        "component_id": "AXIS_01",
        "name": "Axis 1",
        "description": "Rotation motion. Its working range can be restricted using mechanical stops.",
        "robot_id": "ROBOT_001",
        "robot_variant": "IRB 2600-20/1.65",
        "document_references": [
            {
                "document_id": "3HAC085909-001",
                "revision": "K",
                "printed_page": 62,
                "section": "Introduction to Robot Motion"
            },
            {
                "document_id": "3HAC085909-001",
                "revision": "K",
                "printed_page": 76,
                "section": "Limited working range"
            }
        ]
    },

    "AXIS_02": {
        "component_id": "AXIS_02",
        "name": "Axis 2",
        "description": "Arm motion. ABB documents a dedicated motor and gearbox for this axis.",
        "robot_id": "ROBOT_001",
        "robot_variant": "IRB 2600-20/1.65",
        "document_references": [
            {
                "document_id": "3HAC085909-001",
                "revision": "K",
                "printed_page": 62,
                "section": "Introduction to Robot Motion"
            },
            {
                "document_id": "3HAC085909-001",
                "revision": "K",
                "printed_page": 86,
                "section": "3.2 Non-compatible versions of axis-1 and axis-2 gearboxes"
            }
        ]
    },

    "AXIS_03": {
        "component_id": "AXIS_03",
        "name": "Axis 3",
        "description": "Arm motion. The Axis 3 gearbox is located in the upper arm rotational center, underneath the motor attachment.",
        "robot_id": "ROBOT_001",
        "robot_variant": "IRB 2600-20/1.65",
        "document_references": [
            {
                "document_id": "3HAC085909-001",
                "revision": "K",
                "printed_page": 62,
                "section": "Introduction to Robot Motion"
            },
            {
                "document_id": "3HAC035504-001",
                "revision": "AL",
                "printed_page": 133,
                "section": "Axis 3 gearbox location"
            }
        ]
    },

    "AXIS_04": {
        "component_id": "AXIS_04",
        "name": "Axis 4",
        "description": "Rotation motion. Further mechanical details require verification.",
        "robot_id": "ROBOT_001",
        "robot_variant": "IRB 2600-20/1.65",
        "document_references": [
            {
                "document_id": "3HAC085909-001",
                "revision": "K",
                "printed_page": 62,
                "section": "Introduction to Robot Motion"
            }
        ]
    },

    "AXIS_05": {
        "component_id": "AXIS_05",
        "name": "Axis 5",
        "description": "Bend motion. ABB documents play measurement for this axis.",
        "robot_id": "ROBOT_001",
        "robot_variant": "IRB 2600-20/1.65",
        "document_references": [
            {
                "document_id": "3HAC085909-001",
                "revision": "K",
                "printed_page": 62,
                "section": "Introduction to Robot Motion"
            },
            {
                "document_id": "3HAC035504-001",
                "revision": "AL",
                "printed_page": 283,
                "section": "Measuring the play, axis 5"
            }
        ]
    },

    "AXIS_06": {
        "component_id": "AXIS_06",
        "name": "Axis 6",
        "description": "Turn motion. ABB documents synchronization marks and play measurement for this axis.",
        "robot_id": "ROBOT_001",
        "robot_variant": "IRB 2600-20/1.65",
        "document_references": [
            {
                "document_id": "3HAC085909-001",
                "revision": "K",
                "printed_page": 62,
                "section": "Introduction to Robot Motion"
            },
            {
                "document_id": "3HAC035504-001",
                "revision": "AL",
                "printed_page": 285,
                "section": "Measuring the play, axis 6"
            },
            {
                "document_id": "3HAC035504-001",
                "revision": "AL",
                "printed_page": 414,
                "section": "Synchronization marks"
            }
        ]
    }
}


def get_component(component_id):
    component = ROBOT_COMPONENTS.get(component_id)

    if component is None:
        return {
            "status": "NOT_FOUND",
            "message": f"Component {component_id} does not exist."
        }

    return {
        "status": "SUCCESS",
        "component": component
    }


if __name__ == "__main__":
    for component_id in ROBOT_COMPONENTS:
        result = get_component(component_id)
        print(f"\n{component_id}:")
        print(result)
