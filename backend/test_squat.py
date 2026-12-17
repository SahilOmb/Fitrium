import cv2

from pose_detector import PoseDetector
from exercises.squat import Squat

# Initialize objects
detector = PoseDetector()
squat = Squat()

# Open webcam
cap = cv2.VideoCapture(0)

while True:

    success, frame = cap.read()

    if not success:
        print("Camera not detected!")
        break

    # Flip camera
    frame = cv2.flip(frame, 1)

    # Detect body landmarks
    frame = detector.find_pose(frame)

    landmarks = detector.get_landmarks(frame)

    # Calculate squat repetitions
    reps, stage, angle = squat.update(landmarks)

    # Display information
    cv2.putText(
        frame,
        f"Reps: {reps}",
        (30, 50),
        cv2.FONT_HERSHEY_SIMPLEX,
        1,
        (0, 255, 0),
        2
    )

    cv2.putText(
        frame,
        f"Stage: {stage}",
        (30, 100),
        cv2.FONT_HERSHEY_SIMPLEX,
        1,
        (0, 255, 0),
        2
    )

    cv2.putText(
        frame,
        f"Angle: {angle}",
        (30, 150),
        cv2.FONT_HERSHEY_SIMPLEX,
        1,
        (0, 255, 0),
        2
    )

    # Display webcam
    cv2.imshow("Fitrium - AI Squat Counter", frame)

    # Press Q to exit
    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

# Release resources
cap.release()
detector.close()
cv2.destroyAllWindows()