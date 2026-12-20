import cv2
import mediapipe as mp
from pathlib import Path


class PoseDetector:

    def __init__(self):

        self.landmarks = []
        self.visibility = []

        # Get model path
        model_path = (
            Path(__file__).resolve().parent
            / "models"
            / "pose_landmarker_lite.task"
        )

        # Check model file
        if not model_path.exists():
            raise FileNotFoundError(
                f"Pose model not found: {model_path}"
            )

        # MediaPipe options
        options = mp.tasks.vision.PoseLandmarkerOptions(
            base_options=mp.tasks.BaseOptions(
                model_asset_path=str(model_path)
            ),
            running_mode=mp.tasks.vision.RunningMode.VIDEO,
            num_poses=1,
            min_pose_detection_confidence=0.5,
            min_pose_presence_confidence=0.5,
            min_tracking_confidence=0.5
        )

        self.detector = (
            mp.tasks.vision.PoseLandmarker.create_from_options(
                options
            )
        )

        self.timestamp = 0

        # Body connections
        self.connections = [
            (11, 12),
            (11, 13), (13, 15),
            (12, 14), (14, 16),
            (11, 23), (12, 24),
            (23, 24),
            (23, 25), (25, 27),
            (24, 26), (26, 28),
            (27, 29), (29, 31),
            (28, 30), (30, 32)
        ]

    def find_pose(self, frame):

        rgb = cv2.cvtColor(
            frame,
            cv2.COLOR_BGR2RGB
        )

        mp_image = mp.Image(
            image_format=mp.ImageFormat.SRGB,
            data=rgb
        )

        self.timestamp += 33

        results = self.detector.detect_for_video(
            mp_image,
            self.timestamp
        )

        self.landmarks = []
        self.visibility = []

        if results.pose_landmarks:

            h, w, _ = frame.shape

            pose_landmarks = results.pose_landmarks[0]

            # Store all 33 landmarks
            for landmark in pose_landmarks:

                x = int(landmark.x * w)
                y = int(landmark.y * h)

                self.landmarks.append((x, y))

                self.visibility.append(
                    landmark.visibility
                )

            # Draw body connections
            for start, end in self.connections:

                if (
                    self.visibility[start] > 0.5
                    and self.visibility[end] > 0.5
                ):

                    cv2.line(
                        frame,
                        self.landmarks[start],
                        self.landmarks[end],
                        (0, 255, 0),
                        2
                    )

            # Draw visible landmarks
            for index, point in enumerate(self.landmarks):

                if self.visibility[index] > 0.5:

                    cv2.circle(
                        frame,
                        point,
                        5,
                        (0, 0, 255),
                        -1
                    )

        return frame

    def get_landmarks(self, frame=None):

        return self.landmarks

    def get_visibility(self):

        return self.visibility

    def close(self):

        self.detector.close()