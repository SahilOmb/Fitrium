import math


class HighKnees:

    def __init__(self):
        self.reps = 0
        self.stage = "DOWN"
        self.left_lifted = False
        self.right_lifted = False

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

        # Left leg landmarks
        left_hip = landmarks[23]
        left_knee = landmarks[25]
        left_ankle = landmarks[27]

        # Right leg landmarks
        right_hip = landmarks[24]
        right_knee = landmarks[26]
        right_ankle = landmarks[28]

        # Calculate knee angles
        left_angle = self.calculate_angle(
            left_hip, left_knee, left_ankle
        )

        right_angle = self.calculate_angle(
            right_hip, right_knee, right_ankle
        )

        # Detect left knee lift
        if left_knee[1] < left_hip[1] - 30:
            if not self.left_lifted:
                self.left_lifted = True
                self.reps += 1
        else:
            self.left_lifted = False

        # Detect right knee lift
        if right_knee[1] < right_hip[1] - 30:
            if not self.right_lifted:
                self.right_lifted = True
                self.reps += 1
        else:
            self.right_lifted = False

        if self.left_lifted or self.right_lifted:
            self.stage = "UP"
        else:
            self.stage = "DOWN"

        return (
            self.reps,
            self.stage,
            int(left_angle),
            int(right_angle)
        )