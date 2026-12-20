import math
import time


class Plank:

    def __init__(self):
        self.start_time = None
        self.total_time = 0
        self.stage = "NOT STARTED"

    def calculate_angle(self, a, b, c):

        radians = math.atan2(c[1] - b[1], c[0] - b[0]) - \
                  math.atan2(a[1] - b[1], a[0] - b[0])

        angle = abs(radians * 180.0 / math.pi)

        if angle > 180:
            angle = 360 - angle

        return angle

    def update(self, landmarks):

        if len(landmarks) < 29:
            self.stage = "NOT DETECTED"
            return self.stage, self.total_time, 0

        # Body landmarks
        shoulder = landmarks[12]
        hip = landmarks[24]
        ankle = landmarks[28]

        # Calculate body alignment angle
        angle = self.calculate_angle(shoulder, hip, ankle)

        # Correct plank position
        if 160 <= angle <= 180:

            if self.start_time is None:
                self.start_time = time.time()

            self.total_time = int(time.time() - self.start_time)
            self.stage = "CORRECT PLANK"

        else:
            self.start_time = None
            self.stage = "INCORRECT POSTURE"

        return self.stage, self.total_time, int(angle)