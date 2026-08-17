from dataclasses import dataclass


@dataclass
class DieCastingParameters:
    # -----------------------------
    # MATERIAL
    # -----------------------------
    material_name: str = "Aluminium"

    # Approximate aluminium density
    # g/cm³
    density_g_cm3: float = 2.70

    # -----------------------------
    # ALLOWANCES
    # -----------------------------
    shrinkage_percent: float = 1.0
    machining_allowance_mm: float = 0.50
    draft_angle_deg: float = 1.0

    # -----------------------------
    # RUNNER / GATING
    # -----------------------------
    runner_overflow_percent: float = 25.0

    # -----------------------------
    # MACHINE / PRESSURE
    # -----------------------------
    injection_pressure_mpa: float = 70.0
    safety_factor: float = 1.25

    # Extra projected area percentage
    # for preliminary runner/overflow estimation
    projected_area_extra_percent: float = 20.0


def calculate_die_casting(geometry, params=None):
    """
    Preliminary aluminium die-casting calculation.

    geometry is expected from analyze_step():

    {
        "solids": ...,
        "faces": ...,
        "edges": ...,
        "vertices": ...,
        "bounding_box": {
            "length_x": ...,
            "width_y": ...,
            "height_z": ...
        },
        "volume_mm3": ...,
        "center_of_mass": {...}
    }
    """

    if params is None:
        params = DieCastingParameters()

    # ---------------------------------
    # BASIC GEOMETRY
    # ---------------------------------

    volume_mm3 = float(geometry["volume_mm3"])

    length_x = float(
        geometry["bounding_box"]["length_x"]
    )

    width_y = float(
        geometry["bounding_box"]["width_y"]
    )

    height_z = float(
        geometry["bounding_box"]["height_z"]
    )

    # ---------------------------------
    # VOLUME CONVERSION
    # ---------------------------------

    volume_cm3 = volume_mm3 / 1000.0

    # ---------------------------------
    # CASTING WEIGHT
    # ---------------------------------

    casting_weight_g = (
        volume_cm3 * params.density_g_cm3
    )

    casting_weight_kg = (
        casting_weight_g / 1000.0
    )

    # ---------------------------------
    # SHRINKAGE
    # ---------------------------------

    shrinkage_volume_mm3 = (
        volume_mm3
        * params.shrinkage_percent
        / 100.0
    )

    compensated_volume_mm3 = (
        volume_mm3 + shrinkage_volume_mm3
    )

    # ---------------------------------
    # MACHINING ALLOWANCE
    # ---------------------------------

    machining_volume_factor = (
        1.0
        + (
            2.0
            * params.machining_allowance_mm
            / max(
                min(length_x, width_y, height_z),
                1.0
            )
        )
    )

    machining_volume_mm3 = (
        volume_mm3
        * machining_volume_factor
    )

    # ---------------------------------
    # RUNNER + OVERFLOW
    # ---------------------------------

    runner_overflow_weight_g = (
        casting_weight_g
        * params.runner_overflow_percent
        / 100.0
    )

    total_shot_weight_g = (
        casting_weight_g
        + runner_overflow_weight_g
    )

    total_shot_weight_kg = (
        total_shot_weight_g / 1000.0
    )

    # ---------------------------------
    # PROJECTED AREA
    # ---------------------------------

    # Preliminary assumption:
    # XY plane is the projected direction.

    projected_area_mm2 = (
        length_x * width_y
    )

    projected_area_with_runner_mm2 = (
        projected_area_mm2
        * (
            1.0
            + params.projected_area_extra_percent / 100.0
        )
    )

    projected_area_cm2 = (
        projected_area_with_runner_mm2 / 100.0
    )

    # ---------------------------------
    # CLAMPING FORCE
    # ---------------------------------

    # Force = Pressure × Area
    #
    # MPa = N/mm²
    #
    # Result in Newtons.

    theoretical_force_n = (
        params.injection_pressure_mpa
        * projected_area_with_runner_mm2
    )

    design_force_n = (
        theoretical_force_n
        * params.safety_factor
    )

    design_force_kn = (
        design_force_n / 1000.0
    )

    # Approximate metric tons-force
    clamp_force_ton = (
        design_force_kn / 9.80665
    )

    # ---------------------------------
    # BASIC DIE SIZE ESTIMATE
    # ---------------------------------

    die_margin_mm = 50.0

    estimated_die_length_mm = (
        length_x
        + 2 * die_margin_mm
    )

    estimated_die_width_mm = (
        width_y
        + 2 * die_margin_mm
    )

    estimated_die_height_mm = (
        height_z
        + 2 * die_margin_mm
    )

    # ---------------------------------
    # RETURN RESULT
    # ---------------------------------

    return {
        "material": {
            "name": params.material_name,
            "density_g_cm3": params.density_g_cm3,
        },

        "geometry": {
            "volume_mm3": volume_mm3,
            "volume_cm3": volume_cm3,
            "length_x_mm": length_x,
            "width_y_mm": width_y,
            "height_z_mm": height_z,
        },

        "weight": {
            "casting_weight_g": casting_weight_g,
            "casting_weight_kg": casting_weight_kg,
            "runner_overflow_weight_g": runner_overflow_weight_g,
            "total_shot_weight_g": total_shot_weight_g,
            "total_shot_weight_kg": total_shot_weight_kg,
        },

        "shrinkage": {
            "shrinkage_percent": params.shrinkage_percent,
            "shrinkage_volume_mm3": shrinkage_volume_mm3,
            "compensated_volume_mm3": compensated_volume_mm3,
        },

        "machining": {
            "allowance_mm": params.machining_allowance_mm,
            "estimated_volume_mm3": machining_volume_mm3,
        },

        "draft": {
            "draft_angle_deg": params.draft_angle_deg,
        },

        "projected_area": {
            "part_area_mm2": projected_area_mm2,
            "design_area_mm2": projected_area_with_runner_mm2,
            "design_area_cm2": projected_area_cm2,
        },

        "clamping_force": {
            "injection_pressure_mpa": params.injection_pressure_mpa,
            "safety_factor": params.safety_factor,
            "theoretical_force_n": theoretical_force_n,
            "design_force_n": design_force_n,
            "design_force_kn": design_force_kn,
            "clamp_force_ton": clamp_force_ton,
        },

        "preliminary_die_size": {
            "length_mm": estimated_die_length_mm,
            "width_mm": estimated_die_width_mm,
            "height_mm": estimated_die_height_mm,
        },
    }