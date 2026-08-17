from cad.step_reader import analyze_step


file_path = "test_models/casting model.stp"


try:
    result = analyze_step(file_path)

    print("\n==============================")
    print("   CASTING MODEL ANALYSIS")
    print("==============================")

    print(f"Solids   : {result['solids']}")
    print(f"Faces    : {result['faces']}")
    print(f"Edges    : {result['edges']}")
    print(f"Vertices : {result['vertices']}")

    print("\nBounding Box:")
    print(f"Length X : {result['bounding_box']['length_x']} mm")
    print(f"Width Y  : {result['bounding_box']['width_y']} mm")
    print(f"Height Z : {result['bounding_box']['height_z']} mm")

    print(f"\nVolume   : {result['volume_mm3']} mm³")

    print("\nCenter of Mass:")
    print(f"X : {result['center_of_mass']['x']} mm")
    print(f"Y : {result['center_of_mass']['y']} mm")
    print(f"Z : {result['center_of_mass']['z']} mm")

    print("\n==============================")
    print("        ANALYSIS DONE")
    print("==============================\n")


except Exception as error:

    print("\nERROR:")
    print(error)