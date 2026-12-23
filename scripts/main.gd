extends Node2D

const WorldScript = preload("res://scripts/world.gd")
const DuelScript = preload("res://scripts/duel.gd")

var world
var hud: CanvasLayer
var hud_root: Control
var score_label: Label
var message_label: Label
var prompt_label: Label
var interaction_panel: PanelContainer
var interaction_title: Label
var interaction_index := -1
var duel
var duel_layer: CanvasLayer


func _ready() -> void:
	_setup_input()
	world = WorldScript.new()
	add_child(world)
	world.prompt_changed.connect(_on_prompt_changed)
	_build_hud()
	GameState.scores_changed.connect(_update_scores)
	_update_scores()
	_show_message("Добро пожаловать в FreeParty! Гуляйте, общайтесь и устраивайте дуэли.")


func _setup_input() -> void:
	_add_key_action("move_left", KEY_A)
	_add_key_action("move_left", KEY_LEFT)
	_add_key_action("move_right", KEY_D)
	_add_key_action("move_right", KEY_RIGHT)
	_add_key_action("move_up", KEY_W)
	_add_key_action("move_up", KEY_UP)
	_add_key_action("move_down", KEY_S)
	_add_key_action("move_down", KEY_DOWN)
	_add_key_action("interact", KEY_E)
	_add_key_action("duel", KEY_F)
	_add_key_action("cancel", KEY_ESCAPE)
	_add_key_action("choice_1", KEY_1)
	_add_key_action("choice_2", KEY_2)
	_add_key_action("choice_3", KEY_3)


func _add_key_action(action: StringName, keycode: int) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action)
	var event := InputEventKey.new()
	event.physical_keycode = keycode
	if not InputMap.action_has_event(action, event):
		InputMap.action_add_event(action, event)


func _build_hud() -> void:
	hud = CanvasLayer.new()
	add_child(hud)
	hud_root = Control.new()
	hud.add_child(hud_root)
	hud_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	score_label = _make_label(22)
	score_label.position = Vector2(20, 20)
	score_label.size = Vector2(1200, 70)
	hud_root.add_child(score_label)
	message_label = _make_label(20)
	message_label.position = Vector2(20, 100)
	message_label.size = Vector2(1100, 80)
	message_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud_root.add_child(message_label)
	prompt_label = _make_label(22)
	prompt_label.position = Vector2(20, 600)
	prompt_label.size = Vector2(1240, 40)
	prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hud_root.add_child(prompt_label)
	var help_label := _make_label(16)
	help_label.position = Vector2(20, 660)
	help_label.size = Vector2(1240, 50)
	help_label.text = "WASD/стрелки — движение | E — взаимодействие | F — дуэль | Esc — закрывать меню"
	hud_root.add_child(help_label)
	interaction_panel = PanelContainer.new()
	interaction_panel.position = Vector2(420, 190)
	interaction_panel.size = Vector2(440, 340)
	interaction_panel.visible = false
	hud_root.add_child(interaction_panel)
	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 12)
	interaction_panel.add_child(vbox)
	interaction_title = _make_label(24)
	vbox.add_child(interaction_title)
	var kiss_button := Button.new()
	kiss_button.text = "1 — Поцеловать"
	kiss_button.pressed.connect(_perform_interaction.bind("kiss"))
	vbox.add_child(kiss_button)
	var kick_button := Button.new()
	kick_button.text = "2 — Пнуть"
	kick_button.pressed.connect(_perform_interaction.bind("kick"))
	vbox.add_child(kick_button)
	var emote_button := Button.new()
	emote_button.text = "3 — Эмоция"
	emote_button.pressed.connect(_perform_interaction.bind("emote"))
	vbox.add_child(emote_button)
	var close_button := Button.new()
	close_button.text = "Esc — назад"
	close_button.pressed.connect(_close_interaction)
	vbox.add_child(close_button)


func _make_label(font_size: int) -> Label:
	var label := Label.new()
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", Color.WHITE)
	return label


func _unhandled_input(event: InputEvent) -> void:
	if duel != null:
		return
	if interaction_index >= 0:
		if event.is_action_pressed("choice_1"):
			_perform_interaction("kiss")
		elif event.is_action_pressed("choice_2"):
			_perform_interaction("kick")
		elif event.is_action_pressed("choice_3"):
			_perform_interaction("emote")
		elif event.is_action_pressed("cancel"):
			_close_interaction()
		else:
			return
		get_viewport().set_input_as_handled()
		return
	if event.is_action_pressed("interact") and world.nearby_index >= 0:
		_open_interaction(world.nearby_index)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("duel"):
		_start_duel()
		get_viewport().set_input_as_handled()


func _open_interaction(index: int) -> void:
	interaction_index = index
	world.input_enabled = false
	interaction_title.text = "Взаимодействие: %s" % world.npcs[index]["name"]
	interaction_panel.visible = true
	prompt_label.text = ""


func _close_interaction() -> void:
	interaction_panel.visible = false
	interaction_index = -1
	world.input_enabled = true


func _perform_interaction(action: String) -> void:
	if interaction_index < 0:
		return
	var text: String = world.perform_interaction(interaction_index, action)
	_show_message(text)
	_close_interaction()


func _start_duel() -> void:
	if duel != null:
		return
	_close_interaction()
	world.input_enabled = false
	hud_root.visible = false
	duel_layer = CanvasLayer.new()
	duel_layer.layer = 10
	add_child(duel_layer)
	duel = DuelScript.new()
	duel_layer.add_child(duel)
	duel.exit_requested.connect(_on_duel_exit)


func _on_duel_exit() -> void:
	if duel != null:
		duel.queue_free()
		duel = null
	if duel_layer != null:
		duel_layer.queue_free()
		duel_layer = null
	hud_root.visible = true
	world.input_enabled = true
	_show_message("Возвращение в мир. F — новая дуэль.")


func _on_prompt_changed(text: String) -> void:
	if interaction_index < 0 and duel == null:
		prompt_label.text = text


func _show_message(text: String) -> void:
	message_label.text = text


func _update_scores() -> void:
	if score_label != null:
		score_label.text = GameState.score_text()
