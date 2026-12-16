import cv2
import mediapipe as mp

class PoseDetector:

    def __init__(self):
        self.mp_pose = mp.tasks.vision
        self.mp_draw = mp.tasks.vision
        self.landmarks = []

        options = mp.tasks.vision.PoseLandmarkerOptions(
            base_options=mp.tasks.BaseOptions(
                model_asset_path="models/pose_landmarker_lite.task"
            ),
            running_mode=mp.tasks.vision.RunningMode.VIDEO
        )

        self.detector = mp.tasks.vision.PoseLandmarker.create_from_options(options)
        self.timestamp = 0

    def find_pose(self, frame):

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

        mp_image = mp.Image(
            image_format=mp.ImageFormat.SRGB,
            data=rgb
        )

        self.timestamp += 33

        results = self.detector.detect_for_video(mp_image, self.timestamp)

        self.landmarks = []

        if results.pose_landmarks:

            h, w, _ = frame.shape

            for landmark in results.pose_landmarks[0]:

                x = int(landmark.x * w)
                y = int(landmark.y * h)

                self.landmarks.append((x, y))

            connections = mp.tasks.vision.PoseLandmarksConnections.POSE_LANDMARKS

            for connection in connections:
                start = connection.start
                end = connection.end

                cv2.line(
                    frame,
                    self.landmarks[start],
                    self.landmarks[end],
                    (0, 255, 0),
                    2
                )

            for point in self.landmarks:
                cv2.circle(frame, point, 5, (0, 0, 255), -1)

        return frame

    def get_landmarks(self, frame):
        return self.landmarks

    def close(self):
        self.detector.close()