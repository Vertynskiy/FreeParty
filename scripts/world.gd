extends Node2D

signal prompt_changed(text: String)

var world_size := Vector2(2400, 1600)
var player_position := Vector2(1200, 800)
var player_speed := 260.0
var input_enabled := true
var nearby_index := -1
var camera: Camera2D
var npcs: Array = [
	{
		"name": "Маша",
		"position": Vector2(900, 600),
		"color": Color(0.95, 0.45, 0.55),
		"emotion": "нейтральная",
		"affection": 0,
		"reaction_timer": 0.0,
	},
	{
		"name": "Петя",
		"position": Vector2(1500, 700),
		"color": Color(0.45, 0.65, 0.95),
		"emotion": "нейтральный",
		"affection": 0,
		"reaction_timer": 0.0,
	},
	{
		"name": "Лиса",
		"position": Vector2(1000, 1100),
		"color": Color(0.95, 0.65, 0.25),
		"emotion": "нейтральная",
		"affection": 0,
		"reaction_timer": 0.0,
	},
	{
		"name": "Робот",
		"position": Vector2(1750, 1150),
		"color": Color(0.55, 0.85, 0.65),
		"emotion": "нейтральный",
		"affection": 0,
		"reaction_timer": 0.0,
	},
]
var buildings: Array = [
	Rect2(250, 220, 360, 240),
	Rect2(1550, 220, 420, 260),
	Rect2(300, 1120, 420, 220),
	Rect2(1500, 1100, 500, 260),
]
var trees: Array = [
	Vector2(180, 700),
	Vector2(650, 400),
	Vector2(720, 900),
	Vector2(1350, 350),
	Vector2(2050, 650),
	Vector2(800, 1350),
	Vector2(1250, 1250),
	Vector2(2150, 1350),
]


func _ready() -> void:
	camera = Camera2D.new()
	camera.position = player_position
	camera.position_smoothing_enabled = true
	camera.position_smoothing_speed = 5.0
	camera.limit_left = 0
	camera.limit_top = 0
	camera.limit_right = int(world_size.x)
	camera.limit_bottom = int(world_size.y)
	add_child(camera)
	camera.make_current()


func _physics_process(delta: float) -> void:
	if input_enabled:
		var direction := Input.get_vector("move_left", "move_right", "move_up", "move_down")
		player_position += direction * player_speed * delta
		player_position = _clamp_position(player_position)
	for i in range(npcs.size()):
		var npc: Dictionary = npcs[i]
		var timer: float = npc["reaction_timer"]
		if timer > 0.0:
			timer = maxf(0.0, timer - delta)
			npc["reaction_timer"] = timer
			if timer == 0.0:
				npc["emotion"] = "нейтральная" if str(npc["name"]) in ["Маша", "Лиса"] else "нейтральный"
	if camera != null:
		camera.position = player_position
	_update_nearby()
	queue_redraw()


func _update_nearby() -> void:
	var nearest := -1
	var nearest_distance := 100.0
	for i in range(npcs.size()):
		var npc_position: Vector2 = npcs[i]["position"]
		var distance := player_position.distance_to(npc_position)
		if distance < nearest_distance:
			nearest_distance = distance
			nearest = i
	if nearest != nearby_index:
		nearby_index = nearest
		if nearby_index >= 0:
			prompt_changed.emit("Рядом: %s — E" % npcs[nearby_index]["name"])
		else:
			prompt_changed.emit("")


func perform_interaction(index: int, action: String) -> String:
	if index < 0 or index >= npcs.size():
		return ""
	var npc: Dictionary = npcs[index]
	var npc_name: String = npc["name"]
	match action:
		"kiss":
			npc["affection"] = int(npc["affection"]) + 5
			npc["emotion"] = "влюблённая" if npc_name in ["Маша", "Лиса"] else "влюблённый"
			npc["reaction_timer"] = 2.0
			return "%s улыбается. Дружба +5" % npc_name
		"kick":
			npc["affection"] = int(npc["affection"]) - 10
			npc["emotion"] = "в шоке"
			npc["reaction_timer"] = 1.5
			var npc_position: Vector2 = npc["position"]
			var away := (npc_position - player_position).normalized()
			if away == Vector2.ZERO:
				away = Vector2.RIGHT
			npc["position"] = _clamp_position(npc_position + away * 70.0)
			return "%s отскочил(-а). Дружба -10" % npc_name
		"emote":
			var emotions: Array = ["весёлая", "грустная", "удивлённая"]
			var current_index := emotions.find(npc["emotion"])
			var next_index := (current_index + 1) % emotions.size()
			npc["emotion"] = emotions[next_index]
			npc["reaction_timer"] = 2.0
			return "%s показывает эмоцию: %s" % [npc_name, npc["emotion"]]
	return ""


func _clamp_position(position: Vector2) -> Vector2:
	return Vector2(clampf(position.x, 60.0, world_size.x - 60.0), clampf(position.y, 60.0, world_size.y - 60.0))


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, world_size), Color(0.10, 0.15, 0.14))
	draw_rect(Rect2(40, 40, world_size.x - 80, world_size.y - 80), Color(0.20, 0.36, 0.27))
	draw_rect(Rect2(1100, 40, 200, world_size.y - 80), Color(0.48, 0.43, 0.32))
	draw_rect(Rect2(40, 760, world_size.x - 80, 160), Color(0.48, 0.43, 0.32))
	draw_circle(Vector2(1800, 400), 180.0, Color(0.20, 0.48, 0.68))
	draw_circle(Vector2(1800, 400), 150.0, Color(0.25, 0.58, 0.78))
	for building in buildings:
		var rect: Rect2 = building
		draw_rect(rect, Color(0.55, 0.35, 0.28))
		draw_rect(rect, Color(0.85, 0.65, 0.45), false, 4.0)
		_draw_centered_text(rect.position + Vector2(0, 45), "Дом", 20, Color.WHITE)
	for tree in trees:
		draw_circle(tree + Vector2(0, 24), 22.0, Color(0.35, 0.24, 0.16))
		draw_circle(tree, 34.0, Color(0.15, 0.48, 0.25))
	for i in range(npcs.size()):
		var npc: Dictionary = npcs[i]
		var npc_position: Vector2 = npc["position"]
		if i == nearby_index:
			draw_arc(npc_position, 36.0, 0.0, TAU, 32, Color(1.0, 0.9, 0.3), 3.0)
		draw_circle(npc_position, 24.0, npc["color"])
		_draw_centered_text(npc_position + Vector2(-80, -52), str(npc["name"]), 18, Color.WHITE)
		_draw_centered_text(npc_position + Vector2(-80, 48), str(npc["emotion"]), 14, Color(0.9, 0.9, 0.9))
	draw_circle(player_position, 26.0, Color(0.30, 0.60, 1.0))
	draw_arc(player_position, 30.0, 0.0, TAU, 32, Color.WHITE, 2.0)
	_draw_centered_text(player_position + Vector2(-60, -54), "Вы", 18, Color.WHITE)


func _draw_text(position: Vector2, text: String, font_size: int, color: Color) -> void:
	var font := ThemeDB.fallback_font
	if font != null:
		draw_string(font, position, text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size, color)


func _draw_centered_text(position: Vector2, text: String, font_size: int, color: Color) -> void:
	var font := ThemeDB.fallback_font
	if font != null:
		draw_string(font, position, text, HORIZONTAL_ALIGNMENT_CENTER, 160.0, font_size, color)
