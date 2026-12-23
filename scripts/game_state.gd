extends Node

signal scores_changed

var scores: Dictionary = {"Игрок 1": 0, "Игрок 2": 0}
var wins: Dictionary = {"Игрок 1": 0, "Игрок 2": 0}


func award_win(player_name: String) -> void:
	if not scores.has(player_name):
		scores[player_name] = 0
		wins[player_name] = 0
	scores[player_name] = int(scores[player_name]) + 100
	wins[player_name] = int(wins[player_name]) + 1
	scores_changed.emit()


func score_text() -> String:
	return "Очки  Игрок 1: %d | Игрок 2: %d\nПобеды  Игрок 1: %d | Игрок 2: %d" % [
		int(scores["Игрок 1"]),
		int(scores["Игрок 2"]),
		int(wins["Игрок 1"]),
		int(wins["Игрок 2"]),
	]


func reset() -> void:
	scores = {"Игрок 1": 0, "Игрок 2": 0}
	wins = {"Игрок 1": 0, "Игрок 2": 0}
	scores_changed.emit()
