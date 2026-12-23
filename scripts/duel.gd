extends Control

signal exit_requested

var current_player := 1
var hp: Dictionary = {}
var reloads: Dictionary = {}
var chambers: Dictionary = {}
var game_over := false
var message := ""
var rng := RandomNumberGenerator.new()
var title_label: Label
var status_label: Label
var message_label: Label
var score_label: Label
var shoot_button: Button
var reload_button: Button
var rematch_button: Button


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	rng.randomize()
	_build_ui()
	_start_round()


func _build_ui() -> void:
	var background := ColorRect.new()
	background.color = Color(0.05, 0.07, 0.12)
	background.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(background)
	background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var center := CenterContainer.new()
	add_child(center)
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(880, 0)
	center.add_child(panel)
	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 24)
	margin.add_theme_constant_override("margin_right", 24)
	margin.add_theme_constant_override("margin_top", 24)
	margin.add_theme_constant_override("margin_bottom", 24)
	panel.add_child(margin)
	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 14)
	margin.add_child(vbox)
	title_label = _make_label("Хлопушечная рулетка — пародия", 32)
	vbox.add_child(title_label)
	var rules := _make_label(
		"6 патронов: 2 хлопушки, 1 лягушка, 3 воды.\n"
		+ "Выстрел по сопернику: хлопушка −1 HP, лягушка −2 HP, вода — 0.\n"
		+ "Перезарядка — 2 раза каждому. Победа — +100 очков.",
		20
	)
	vbox.add_child(rules)
	status_label = _make_label("", 22)
	vbox.add_child(status_label)
	message_label = _make_label("", 20)
	message_label.custom_minimum_size = Vector2(800, 80)
	vbox.add_child(message_label)
	score_label = _make_label("", 20)
	vbox.add_child(score_label)
	var buttons := HBoxContainer.new()
	buttons.add_theme_constant_override("separation", 10)
	vbox.add_child(buttons)
	shoot_button = Button.new()
	shoot_button.text = "1 — Выстрелить"
	shoot_button.pressed.connect(_shoot)
	buttons.add_child(shoot_button)
	reload_button = Button.new()
	reload_button.text = "2 — Перезарядить"
	reload_button.pressed.connect(_reload)
	buttons.add_child(reload_button)
	rematch_button = Button.new()
	rematch_button.text = "1 — Реванш"
	rematch_button.visible = false
	rematch_button.pressed.connect(_start_round)
	buttons.add_child(rematch_button)
	var exit_button := Button.new()
	exit_button.text = "Esc — в мир"
	exit_button.pressed.connect(_request_exit)
	buttons.add_child(exit_button)


func _make_label(text: String, font_size: int) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_size_override("font_size", font_size)
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.custom_minimum_size = Vector2(800, 0)
	return label


func _start_round() -> void:
	current_player = 1
	hp = {1: 3, 2: 3}
	reloads = {1: 2, 2: 2}
	chambers = {1: _make_chambers(), 2: _make_chambers()}
	game_over = false
	message = "Начинает Игрок 1"
	_update_ui()


func _make_chambers() -> Array:
	var items: Array = ["хлопушка", "хлопушка", "лягушка", "вода", "вода", "вода"]
	items.shuffle()
	return items


func _shoot() -> void:
	if game_over:
		return
	var shooter := current_player
	var target := 3 - shooter
	var shooter_chambers: Array = chambers[shooter]
	if shooter_chambers.is_empty():
		shooter_chambers = _make_chambers()
		chambers[shooter] = shooter_chambers
		message = "Барабан пуст — автоматическая перезарядка. "
	var item: String = shooter_chambers.pop_front()
	var damage := 0
	match item:
		"хлопушка":
			damage = 1
		"лягушка":
			damage = 2
	hp[target] = maxi(0, int(hp[target]) - damage)
	message += "%s выстрелил: %s. %s получает %d урона." % [
		_player_name(shooter),
		item,
		_player_name(target),
		damage,
	]
	if int(hp[target]) <= 0:
		_finish_round(shooter)
		return
	_end_turn()


func _reload() -> void:
	if game_over:
		return
	var player := current_player
	if int(reloads[player]) <= 0:
		message = "Перезарядок нет — выстрелите!"
		_update_ui()
		return
	reloads[player] = int(reloads[player]) - 1
	chambers[player] = _make_chambers()
	message = "%s перезарядил барабан. Осталось перезарядок: %d." % [
		_player_name(player),
		reloads[player],
	]
	_end_turn()


func _end_turn() -> void:
	current_player = 3 - current_player
	message += " Ход: %s." % _player_name(current_player)
	_update_ui()


func _finish_round(winner: int) -> void:
	game_over = true
	var winner_name := _player_name(winner)
	GameState.award_win(winner_name)
	message = "%s победил! +100 очков." % winner_name
	_update_ui()


func _player_name(player: int) -> String:
	return "Игрок 1" if player == 1 else "Игрок 2"


func _update_ui() -> void:
	status_label.text = "Ход: %s\nHP  Игрок 1: %d | Игрок 2: %d\nПерезарядки  Игрок 1: %d | Игрок 2: %d" % [
		_player_name(current_player),
		int(hp[1]),
		int(hp[2]),
		int(reloads[1]),
		int(reloads[2]),
	]
	message_label.text = message
	score_label.text = GameState.score_text()
	shoot_button.disabled = game_over
	reload_button.disabled = game_over
	rematch_button.visible = game_over


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("choice_1"):
		if game_over:
			_start_round()
		else:
			_shoot()
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("choice_2"):
		_reload()
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("cancel"):
		_request_exit()
		get_viewport().set_input_as_handled()


func _request_exit() -> void:
	exit_requested.emit()
