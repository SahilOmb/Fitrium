import math


class Curl:

    def __init__(self):
        self.reps = 0
        self.stage = None

    # Calculate angle between three points
    def calculate_angle(self, a, b, c):

        radians = math.atan2(c[1] - b[1], c[0] - b[0]) - \
                  math.atan2(a[1] - b[1], a[0] - b[0])

        angle = abs(radians * 180.0 / math.pi)

        if angle > 180:
            angle = 360 - angle

        return angle

    # Detect biceps curl
    def update(self, landmarks):

        if len(landmarks) < 17:
            return self.reps, self.stage, 0

        # Right arm landmarks
        shoulder = landmarks[12]
        elbow = landmarks[14]
        wrist = landmarks[16]

        # Calculate elbow angle
        angle = self.calculate_angle(
            shoulder,
            elbow,
            wrist
        )

        # Arm fully extended
        if angle > 150:
            self.stage = "DOWN"

        # Arm curled
        if angle < 50 and self.stage == "DOWN":
            self.stage = "UP"
            self.reps += 1

        return self.reps, self.stage, int(angle)