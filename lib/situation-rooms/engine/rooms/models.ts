import type { RoomId } from "../../rooms";

/** Modelle, die jeder Raum vor dem Bauen lädt (siehe ../models.ts) */
export const ROOM_MODELS: Record<RoomId, string[]> = {
  job: [
    "sofa_02", "throw_pillows_01", "modern_arm_chair_01", "modern_coffee_table_01", "mid_century_lounge_chair", "modern_wooden_cabinet", "pachira_aquatica_01",
    "ceramic_vase_01", "ceramic_vase_02", "ceramic_vase_04", "brass_vase_01", "wooden_bowl_01", "food_apple_01", "croissant", "potted_plant_04", "desk_lamp_arm_01",
  ],
  frieden: [
    "Chandelier_03", "GreenChair_01", "ArmChair_01", "Sofa_01", "ClassicConsole_01", "brass_candleholders", "mantel_clock_01", "tea_set_01", "antique_ceramic_vase_01", "vintage_grandfather_clock_01",
    "fancy_picture_frame_01", "fancy_picture_frame_02", "lion_head", "marble_bust_01", "pachira_aquatica_01",
  ],
  bestseller: [
    "ArmChair_01", "Ottoman_01", "Rockingchair_01", "dining_chair_02", "treasure_chest", "vintage_suitcase", "brass_candleholders", "side_table_tall_01", "marble_bust_01", "dutch_ship_medium",
    "book_encyclopedia_set_01", "round_wooden_table_02", "Lantern_01", "round_spectacles", "alarm_clock_01", "magnifying_glass_01",
  ],
  zukunft: ["pachira_aquatica_01", "fern_02", "calathea_orbifolia_01", "potted_plant_04", "binder_notebook"],
  studio: [
    "sofa_02", "throw_pillows_01", "small_wooden_table_01", "wooden_bowl_01", "food_apple_01", "pachira_aquatica_01", "metal_stool_01", "wooden_ladder_02", "Megaphone_01",
    "filmstrip_projector_8mm", "CoffeeCart_01", "wooden_crate_02", "vintage_video_camera",
  ],
  business: [
    "vintage_electric_kettle", "circuit_board", "retro_multimeter", "screwdrivers_02", "pliers", "lightbulb_01", "measuring_tape_01", "adjustable_wrench", "round_spectacles",
    "metal_stool_01", "metal_stool_03", "cross_pein_hammer", "handsaw_wood", "wall_clock", "wooden_table_02", "drill_press_01", "bench_vice_01", "Drill_01", "steel_frame_shelves_01",
    "cardboard_box_01", "plastic_crate_01", "plastic_crate_03", "metal_toolbox", "spray_paint_bottles", "wooden_crate_01", "wooden_crate_02", "classic_laptop", "wicker_basket_01", "boombox",
    "tool_cart", "metal_tool_chest", "CashRegister_01", "food_apple_01", "standing_chalkboard_01", "throw_pillows_01", "pachira_aquatica_01", "planter_pot_clay", "wine_barrel_01", "industrial_pipe_lamp", "hand_truck", "hanging_industrial_lamp",
  ],
  office: ["sofa_02", "throw_pillows_01", "modern_arm_chair_01", "ceramic_vase_01", "pachira_aquatica_01", "fern_02", "calathea_orbifolia_01", "potted_plant_04"],
  factory: ["tool_cart", "metal_tool_chest", "steel_frame_shelves_01", "hand_truck", "hanging_industrial_lamp", "plastic_crate_01", "plastic_crate_03", "cardboard_box_01", "metal_toolbox", "Drill_01", "pachira_aquatica_01", "wall_clock"],
  klinik: ["pachira_aquatica_01", "calathea_orbifolia_01", "modern_arm_chair_01", "potted_plant_04", "binder_notebook", "wall_clock", "ceramic_vase_02"],
};

/** Möbel zum Hinzufügen (Gestalten) – kommen nach dem Betreten nach */
export const CATALOG_MODELS = ["ArmChair_01", "potted_plant_02", "round_wooden_table_02", "horse_statue_01"];
