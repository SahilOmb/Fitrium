import math

class Lunges:

    def __init__(self):
        self.reps = 0
        self.stage = None

    def calculate_angle(self, a, b, c):

        radians = math.atan2(c[1] - b[1], c[0] - b[0]) - \
                  math.atan2(a[1] - b[1], a[0] - b[0])

        angle = abs(radians * 180.0 / math.pi)

        if angle > 180:
            angle = 360 - angle

        return angle

    def update(self, landmarks):

        if len(landmarks) < 29:
            return self.reps, self.stage, 0, 0

        # Right leg landmarks
        right_hip = landmarks[24]
        right_knee = landmarks[26]
        right_ankle = landmarks[28]

        # Left leg landmarks
        left_hip = landmarks[23]
        left_knee = landmarks[25]
        left_ankle = landmarks[27]

        # Calculate both knee angles
        right_angle = self.calculate_angle(
            right_hip, right_knee, right_ankle
        )

        left_angle = self.calculate_angle(
            left_hip, left_knee, left_ankle
        )

        # Standing position
        if right_angle > 150 and left_angle > 150:

            if self.stage == "DOWN":
                self.reps += 1

            self.stage = "UP"

        # Lunge position (either leg)
        elif min(right_angle, left_angle) < 110:

            self.stage = "DOWN"

        return self.reps, self.stage, int(left_angle), int(right_angle)