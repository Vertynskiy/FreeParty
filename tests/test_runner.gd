extends Node

const WorldScript = preload("res://scripts/world.gd")
const DuelScript = preload("res://scripts/duel.gd")

var failures: Array[String] = []


func _ready() -> void:
	call_deferred("_run_tests")


func _run_tests() -> void:
	_test_scores()
	_test_world_interactions()
	await _test_duel()
	if failures.is_empty():
		print("TESTS PASSED")
		get_tree().quit(0)
	else:
		for failure in failures:
			push_error(failure)
		get_tree().quit(1)


func _check(condition: bool, message: String) -> void:
	if not condition:
		failures.append(message)


func _test_scores() -> void:
	GameState.reset()
	GameState.award_win("Игрок 1")
	_check(int(GameState.scores["Игрок 1"]) == 100, "Победа должна давать 100 очков")
	_check(int(GameState.wins["Игрок 1"]) == 1, "Победа должна увеличивать счётчик побед")


func _test_world_interactions() -> void:
	var world = WorldScript.new()
	world.player_position = world.npcs[0]["position"] + Vector2(10, 0)
	world._update_nearby()
	_check(world.nearby_index == 0, "NPC должен определяться как ближайший")
	var affection: int = world.npcs[0]["affection"]
	world.perform_interaction(0, "kiss")
	_check(int(world.npcs[0]["affection"]) == affection + 5, "Поцелуй должен увеличивать дружбу")
	world.perform_interaction(0, "kick")
	_check(int(world.npcs[0]["affection"]) == affection - 5, "Пинок должен уменьшать дружбу")
	world.perform_interaction(0, "emote")
	_check(str(world.npcs[0]["emotion"]) != "в шоке", "Эмоция должна менять состояние NPC")
	world.free()


func _test_duel() -> void:
	var duel = DuelScript.new()
	add_child(duel)
	await get_tree().process_frame
	GameState.reset()
	duel.current_player = 1
	duel.hp = {1: 3, 2: 1}
	duel.reloads = {1: 2, 2: 2}
	duel.chambers = {1: ["хлопушка"], 2: []}
	duel.game_over = false
	duel._shoot()
	_check(int(duel.hp[2]) == 0, "Хлопушка должна наносить урон")
	_check(duel.game_over, "Дуэль должна завершаться при нулевом HP")
	_check(int(GameState.scores["Игрок 1"]) == 100, "Победитель дуэли должен получать очки")
	duel._start_round()
	var old_reloads: int = duel.reloads[1]
	duel._reload()
	_check(int(duel.reloads[1]) == old_reloads - 1, "Перезарядка должна расходовать заряд")
	_check(duel.current_player == 2, "Перезарядка должна передавать ход")
	duel.queue_free()
	await get_tree().process_frame
