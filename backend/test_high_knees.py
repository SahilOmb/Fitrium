import cv2

from pose_detector import PoseDetector
from exercises.high_knees import HighKnees


detector = PoseDetector()
exercise = HighKnees()

cap = cv2.VideoCapture(0)

while True:

    success, frame = cap.read()

    if not success:
        print("Camera not detected!")
        break

    frame = cv2.flip(frame, 1)

    frame = detector.find_pose(frame)

    landmarks = detector.get_landmarks(frame)

    reps, stage, left_angle, right_angle = exercise.update(
        landmarks
    )

    cv2.putText(
        frame,
        f"Reps: {reps}",
        (20, 50),
        cv2.FONT_HERSHEY_SIMPLEX,
        1,
        (0, 255, 0),
        2
    )

    cv2.putText(
        frame,
        f"Stage: {stage}",
        (20, 90),
        cv2.FONT_HERSHEY_SIMPLEX,
        1,
        (0, 255, 0),
        2
    )

    cv2.putText(
        frame,
        f"Left Angle: {left_angle}",
        (20, 130),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (255, 255, 0),
        2
    )

    cv2.putText(
        frame,
        f"Right Angle: {right_angle}",
        (20, 165),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.7,
        (255, 255, 0),
        2
    )

    cv2.imshow("Fitrium - High Knees", frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break


cap.release()
detector.close()
cv2.destroyAllWindows()