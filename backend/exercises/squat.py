import math


class Squat:

    def __init__(self):
        self.reps = 0
        self.stage = None

    # Calculate angle between three body points
    def calculate_angle(self, a, b, c):

        radians = math.atan2(c[1] - b[1], c[0] - b[0]) - \
                  math.atan2(a[1] - b[1], a[0] - b[0])

        angle = abs(radians * 180.0 / math.pi)

        if angle > 180:
            angle = 360 - angle

        return angle

    # Detect squat movement
    def update(self, landmarks):

        if len(landmarks) < 29:
            return self.reps, self.stage, 0

        # Right-side body landmarks
        hip = landmarks[24]
        knee = landmarks[26]
        ankle = landmarks[28]

        # Calculate knee angle
        angle = self.calculate_angle(hip, knee, ankle)

        # Standing position
        if angle > 160:
            self.stage = "UP"

        # Squatting position
        if angle < 90 and self.stage == "UP":
            self.stage = "DOWN"
            self.reps += 1

        return self.reps, self.stage, int(angle)