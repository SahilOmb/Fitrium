import cv2

from pose_detector import PoseDetector
from exercises.lunges import Lunges

detector = PoseDetector()
lunges = Lunges()

cap = cv2.VideoCapture(0)

while True:

    success, frame = cap.read()

    if not success:
        print("Camera not detected!")
        break

    frame = cv2.flip(frame, 1)

    frame = detector.find_pose(frame)

    landmarks = detector.get_landmarks(frame)

    reps, stage, left_angle, right_angle = lunges.update(landmarks)

    cv2.putText(frame, f"Lunges Reps: {reps}",
                (30, 50), cv2.FONT_HERSHEY_SIMPLEX,
                0.8, (0, 255, 0), 2)

    cv2.putText(frame, f"Stage: {stage}",
                (30, 100), cv2.FONT_HERSHEY_SIMPLEX,
                0.8, (0, 255, 0), 2)

    cv2.putText(frame, f"Left Knee: {left_angle}",
                (30, 150), cv2.FONT_HERSHEY_SIMPLEX,
                0.8, (255, 0, 0), 2)

    cv2.putText(frame, f"Right Knee: {right_angle}",
                (30, 200), cv2.FONT_HERSHEY_SIMPLEX,
                0.8, (0, 255, 255), 2)

    cv2.imshow("Fitrium - Lunges Counter", frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
detector.close()
cv2.destroyAllWindows()
