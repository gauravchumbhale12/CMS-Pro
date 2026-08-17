from cad.step_reader import analyze_step
from calculation_engine import (
    calculate_die_casting,
    DieCastingParameters,
)


# ---------------------------------------
# STEP MODEL
# ---------------------------------------

file_path = "test_models/casting model.stp"


# ---------------------------------------
# READ CAD MODEL
# ---------------------------------------

geometry = analyze_step(file_path)


# ---------------------------------------
# ALUMINIUM DIE CASTING PARAMETERS
# ---------------------------------------

params = DieCastingParameters(
    material_name="Aluminium",
    density_g_cm3=2.70,

    # Temporary assumptions
    shrinkage_percent=1.0,
    machining_allowance_mm=0.50,
    draft_angle_deg=1.0,

    runner_overflow_percent=25.0,

    injection_pressure_mpa=70.0,
    safety_factor=1.25,

    projected_area_extra_percent=20.0,
)


# ---------------------------------------
# CALCULATE
# ---------------------------------------

result = calculate_die_casting(
    geometry,
    params
)


# ---------------------------------------
# PRINT REPORT
# ---------------------------------------

print()
print("======================================")
print("   ALUMINIUM DIE CASTING CALCULATION")
print("======================================")

print()
print("MATERIAL")
print("--------------------------------------")
print(f"Material        : {result['material']['name']}")
print(
    f"Density         : "
    f"{result['material']['density_g_cm3']:.3f} g/cm³"
)

print()
print("CASTING GEOMETRY")
print("--------------------------------------")
print(
    f"Length          : "
    f"{result['geometry']['length_x_mm']:.3f} mm"
)
print(
    f"Width           : "
    f"{result['geometry']['width_y_mm']:.3f} mm"
)
print(
    f"Height          : "
    f"{result['geometry']['height_z_mm']:.3f} mm"
)
print(
    f"Volume          : "
    f"{result['geometry']['volume_mm3']:.3f} mm³"
)
print(
    f"Volume          : "
    f"{result['geometry']['volume_cm3']:.3f} cm³"
)

print()
print("WEIGHT")
print("--------------------------------------")
print(
    f"Casting Weight  : "
    f"{result['weight']['casting_weight_g']:.3f} g"
)
print(
    f"Casting Weight  : "
    f"{result['weight']['casting_weight_kg']:.3f} kg"
)
print(
    f"Runner/Overflow : "
    f"{result['weight']['runner_overflow_weight_g']:.3f} g"
)
print(
    f"Total Shot      : "
    f"{result['weight']['total_shot_weight_g']:.3f} g"
)
print(
    f"Total Shot      : "
    f"{result['weight']['total_shot_weight_kg']:.3f} kg"
)

print()
print("SHRINKAGE")
print("--------------------------------------")
print(
    f"Shrinkage       : "
    f"{result['shrinkage']['shrinkage_percent']:.3f} %"
)
print(
    f"Shrink Volume   : "
    f"{result['shrinkage']['shrinkage_volume_mm3']:.3f} mm³"
)

print()
print("MACHINING")
print("--------------------------------------")
print(
    f"Allowance       : "
    f"{result['machining']['allowance_mm']:.3f} mm"
)

print()
print("DRAFT")
print("--------------------------------------")
print(
    f"Draft Angle     : "
    f"{result['draft']['draft_angle_deg']:.3f}°"
)

print()
print("PROJECTED AREA")
print("--------------------------------------")
print(
    f"Part Area       : "
    f"{result['projected_area']['part_area_mm2']:.3f} mm²"
)
print(
    f"Design Area     : "
    f"{result['projected_area']['design_area_mm2']:.3f} mm²"
)
print(
    f"Design Area     : "
    f"{result['projected_area']['design_area_cm2']:.3f} cm²"
)

print()
print("CLAMPING FORCE")
print("--------------------------------------")
print(
    f"Pressure        : "
    f"{result['clamping_force']['injection_pressure_mpa']:.3f} MPa"
)
print(
    f"Safety Factor   : "
    f"{result['clamping_force']['safety_factor']:.3f}"
)
print(
    f"Force           : "
    f"{result['clamping_force']['design_force_kn']:.3f} kN"
)
print(
    f"Force           : "
    f"{result['clamping_force']['clamp_force_ton']:.3f} ton"
)

print()
print("PRELIMINARY DIE SIZE")
print("--------------------------------------")
print(
    f"Length          : "
    f"{result['preliminary_die_size']['length_mm']:.3f} mm"
)
print(
    f"Width           : "
    f"{result['preliminary_die_size']['width_mm']:.3f} mm"
)
print(
    f"Height          : "
    f"{result['preliminary_die_size']['height_mm']:.3f} mm"
)

print()
print("======================================")
print("       CALCULATION COMPLETE")
print("======================================")
print()