from exercises.squat import Squat
from exercises.curl import Curl
from exercises.shoulder_press import ShoulderPress
from exercises.lunges import Lunges
from exercises.plank import Plank
from exercises.lateral_raises import LateralRaises
from exercises.high_knees import HighKnees


class ExerciseManager:

    def __init__(self, exercise_name):

        self.exercise_name = exercise_name.lower().replace(" ", "_")

        exercise_classes = {
            "squat": Squat,
            "squats": Squat,
            "curl": Curl,
            "biceps_curls": Curl,
            "shoulder_press": ShoulderPress,
            "lunges": Lunges,
            "plank": Plank,
            "lateral_raises": LateralRaises,
            "high_knees": HighKnees
        }

        if self.exercise_name not in exercise_classes:
            raise ValueError("Invalid exercise name")

        self.exercise = exercise_classes[self.exercise_name]()

    def update(self, landmarks):

        result = self.exercise.update(landmarks)

        if self.exercise_name == "plank":

            stage, duration, angle = result

            return {
                "exercise": "Plank",
                "stage": stage,
                "duration": duration,
                "angle": angle
            }

        if self.exercise_name in ["lunges", "lateral_raises", "high_knees"]:

            reps, stage, left_angle, right_angle = result

            return {
                "exercise": self.exercise_name,
                "reps": reps,
                "stage": stage,
                "left_angle": left_angle,
                "right_angle": right_angle
            }

        reps, stage, angle = result

        return {
            "exercise": self.exercise_name,
            "reps": reps,
            "stage": stage,
            "angle": angle
        }