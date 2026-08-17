from dataclasses import dataclass


@dataclass
class DieDesignParameters:
    """
    Preliminary die design parameters.

    हे values सध्या assumptions आहेत.
    Actual production values नंतर बदलता येतील.
    """

    # ---------------------------------
    # DIE BASE MARGIN
    # ---------------------------------

    die_margin_x_mm: float = 50.0
    die_margin_y_mm: float = 50.0

    # ---------------------------------
    # DIE HEIGHT
    # ---------------------------------

    fixed_plate_extra_mm: float = 40.0
    moving_plate_extra_mm: float = 40.0

    # ---------------------------------
    # PARTING / CAVITY
    # ---------------------------------

    cavity_extra_mm: float = 2.0

    # ---------------------------------
    # RUNNER
    # ---------------------------------

    runner_diameter_mm: float = 12.0

    # ---------------------------------
    # GATE
    # ---------------------------------

    gate_width_mm: float = 8.0
    gate_thickness_mm: float = 2.0

    # ---------------------------------
    # OVERFLOW
    # ---------------------------------

    overflow_width_mm: float = 20.0
    overflow_length_mm: float = 30.0
    overflow_depth_mm: float = 3.0

    # ---------------------------------
    # EJECTOR
    # ---------------------------------

    ejector_diameter_mm: float = 10.0

    # ---------------------------------
    # SAFETY
    # ---------------------------------

    safety_margin_mm: float = 10.0


def generate_die_design(calculation, params=None):
    """
    Preliminary die design generator.

    calculation:
        Output from calculate_die_casting()

    Returns:
        Die design parameters which will later be used
        to generate actual CadQuery geometry.
    """

    if params is None:
        params = DieDesignParameters()

    geometry = calculation["geometry"]

    part_length = float(
        geometry["length_x_mm"]
    )

    part_width = float(
        geometry["width_y_mm"]
    )

    part_height = float(
        geometry["height_z_mm"]
    )

    # ---------------------------------
    # PART SIZE WITH CAVITY ALLOWANCE
    # ---------------------------------

    cavity_length = (
        part_length
        + 2.0 * params.cavity_extra_mm
    )

    cavity_width = (
        part_width
        + 2.0 * params.cavity_extra_mm
    )

    cavity_height = (
        part_height
        + 2.0 * params.cavity_extra_mm
    )

    # ---------------------------------
    # DIE BASE SIZE
    # ---------------------------------

    die_length = (
        part_length
        + 2.0 * params.die_margin_x_mm
        + 2.0 * params.safety_margin_mm
    )

    die_width = (
        part_width
        + 2.0 * params.die_margin_y_mm
        + 2.0 * params.safety_margin_mm
    )

    die_height = (
        cavity_height
        + params.fixed_plate_extra_mm
        + params.moving_plate_extra_mm
    )

    # ---------------------------------
    # FIXED / MOVING HALF
    # ---------------------------------

    fixed_half_height = (
        params.fixed_plate_extra_mm
        + cavity_height / 2.0
    )

    moving_half_height = (
        params.moving_plate_extra_mm
        + cavity_height / 2.0
    )

    # ---------------------------------
    # RUNNER
    # ---------------------------------

    runner_diameter = params.runner_diameter_mm

    # ---------------------------------
    # GATE
    # ---------------------------------

    gate_width = params.gate_width_mm
    gate_thickness = params.gate_thickness_mm

    # ---------------------------------
    # OVERFLOW
    # ---------------------------------

    overflow_width = params.overflow_width_mm
    overflow_length = params.overflow_length_mm
    overflow_depth = params.overflow_depth_mm

    # ---------------------------------
    # MACHINE FORCE
    # ---------------------------------

    clamp_force_kn = float(
        calculation["clamping_force"]["design_force_kn"]
    )

    clamp_force_ton = float(
        calculation["clamping_force"]["clamp_force_ton"]
    )

    # ---------------------------------
    # RETURN DIE DESIGN
    # ---------------------------------

    return {

        "part": {
            "length_mm": part_length,
            "width_mm": part_width,
            "height_mm": part_height,
        },

        "cavity": {
            "length_mm": cavity_length,
            "width_mm": cavity_width,
            "height_mm": cavity_height,
        },

        "die_base": {
            "length_mm": die_length,
            "width_mm": die_width,
            "height_mm": die_height,
        },

        "die_halves": {
            "fixed_half_height_mm": fixed_half_height,
            "moving_half_height_mm": moving_half_height,
        },

        "runner": {
            "diameter_mm": runner_diameter,
        },

        "gate": {
            "width_mm": gate_width,
            "thickness_mm": gate_thickness,
        },

        "overflow": {
            "width_mm": overflow_width,
            "length_mm": overflow_length,
            "depth_mm": overflow_depth,
        },

        "ejector": {
            "diameter_mm": params.ejector_diameter_mm,
        },

        "machine": {
            "clamp_force_kn": clamp_force_kn,
            "clamp_force_ton": clamp_force_ton,
        },

    }