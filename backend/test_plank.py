import cv2

from pose_detector import PoseDetector
from exercises.plank import Plank

detector = PoseDetector()
plank = Plank()

cap = cv2.VideoCapture(0)

while True:

    success, frame = cap.read()

    if not success:
        print("Camera not detected!")
        break

    frame = cv2.flip(frame, 1)

    frame = detector.find_pose(frame)

    landmarks = detector.get_landmarks(frame)

    stage, total_time, angle = plank.update(landmarks)

    minutes = total_time // 60
    seconds = total_time % 60

    cv2.putText(frame, f"Plank Time: {minutes:02d}:{seconds:02d}",
                (30, 50), cv2.FONT_HERSHEY_SIMPLEX,
                0.8, (0, 255, 0), 2)

    cv2.putText(frame, f"Status: {stage}",
                (30, 100), cv2.FONT_HERSHEY_SIMPLEX,
                0.8, (0, 255, 0), 2)

    cv2.putText(frame, f"Body Angle: {angle}",
                (30, 150), cv2.FONT_HERSHEY_SIMPLEX,
                0.8, (255, 0, 0), 2)

    cv2.imshow("Fitrium - Plank Detector", frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
detector.close()
cv2.destroyAllWindows() 