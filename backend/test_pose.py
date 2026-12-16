import cv2
from pose_detector import PoseDetector

# Initialize pose detector
detector = PoseDetector()

# Start webcam
cap = cv2.VideoCapture(0)

while True:

    success, frame = cap.read()

    if not success:
        print("Camera not detected!")
        break

    # Flip camera
    frame = cv2.flip(frame, 1)

    # Detect body pose
    detector.find_pose(frame)

    # Get body landmarks
    landmarks = detector.get_landmarks(frame)

    print("Landmarks detected:", len(landmarks))

    # Display webcam
    cv2.imshow("AI Fitness Trainer - Pose Detection", frame)

    # Press Q to exit
    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

# Release resources
cap.release()
detector.close()
cv2.destroyAllWindows()