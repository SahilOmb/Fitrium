import cv2

from pose_detector import PoseDetector
from exercises.curl import Curl

# Initialize objects
detector = PoseDetector()
curl = Curl()

# Open webcam
cap = cv2.VideoCapture(0)

while True:

    success, frame = cap.read()

    if not success:
        print("Camera not detected!")
        break

    frame = cv2.flip(frame, 1)

    # Detect pose
    frame = detector.find_pose(frame)

    landmarks = detector.get_landmarks(frame)

    # Calculate biceps curls
    reps, stage, angle = curl.update(landmarks)

    # Display repetitions
    cv2.putText(
        frame,
        f"Biceps Reps: {reps}",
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
        f"Elbow Angle: {angle}",
        (30, 150),
        cv2.FONT_HERSHEY_SIMPLEX,
        1,
        (0, 255, 0),
        2
    )

    cv2.imshow("Fitrium - Biceps Curl Counter", frame)

    # Press Q to exit
    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
detector.close()
cv2.destroyAllWindows()