class ShoulderPress:

    def __init__(self):
        self.reps = 0
        self.stage = None

    def calculate_angle(self, a, b, c):
        import math

        radians = math.atan2(c[1] - b[1], c[0] - b[0]) - \
                  math.atan2(a[1] - b[1], a[0] - b[0])

        angle = abs(radians * 180.0 / math.pi)

        if angle > 180:
            angle = 360 - angle

        return angle

    def update(self, landmarks):

        if len(landmarks) < 17:
            return self.reps, self.stage, 0

        shoulder = landmarks[12]
        elbow = landmarks[14]
        wrist = landmarks[16]

        angle = self.calculate_angle(shoulder, elbow, wrist)

        # Arms extended above the head
        if angle > 150:
            if self.stage == "DOWN":
                self.reps += 1

            self.stage = "UP"

        # Elbows bent at shoulder level
        elif angle < 90:
            self.stage = "DOWN"

        return self.reps, self.stage, int(angle)