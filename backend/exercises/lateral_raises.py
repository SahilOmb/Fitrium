import math


class LateralRaises:

    def __init__(self):
        self.reps = 0
        self.stage = "DOWN"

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

        # Right arm landmarks
        right_hip = landmarks[24]
        right_shoulder = landmarks[12]
        right_elbow = landmarks[14]

        # Left arm landmarks
        left_hip = landmarks[23]
        left_shoulder = landmarks[11]
        left_elbow = landmarks[13]

        # Calculate shoulder angles
        right_angle = self.calculate_angle(
            right_hip, right_shoulder, right_elbow
        )

        left_angle = self.calculate_angle(
            left_hip, left_shoulder, left_elbow
        )

        # Both arms raised
        if right_angle > 70 and left_angle > 70:

            if self.stage == "DOWN":
                self.stage = "UP"

        # Both arms lowered
        elif right_angle < 30 and left_angle < 30:

            if self.stage == "UP":
                self.reps += 1

            self.stage = "DOWN"

        return self.reps, self.stage, int(left_angle), int(right_angle)