import cv2
from image_processor import process_image_to_pdf

def list_cameras(max_index=5):
    print("Scanning for available cameras...")
    available = []
    for i in range(max_index):
        cap = cv2.VideoCapture(i)
        if cap.isOpened():
            print(f"Camera {i} is available")
            available.append(i)
            cap.release()
    if not available:
        print("No cameras found.")
    return available

class CameraManager:
    def __init__(self, camera_index=0):
        self.cap = cv2.VideoCapture(camera_index)
        if not self.cap.isOpened():
            raise ValueError("Unable to open camera")
        
    def show_live_feed(self, fps=30):
        print("Press 's' to save a frame and process with docTR, 'q' to quit.")
        while True:
            ret, frame = self.cap.read()
            if not ret:
                print("Failed to grab frame")
                break
            cv2.imshow("Live Feed", frame)
            key = cv2.waitKey(int(1000 / fps)) & 0xFF
            if key == ord('s'):
                filename = "captured_frame.jpg"
                cv2.imwrite(filename, frame)
                print(f"Frame saved as {filename}")
                # NEW: Call docTR function immediately after saving
                process_image_to_pdf(filename)
            elif key == ord('q'):
                break
        self.cap.release()
        cv2.destroyAllWindows()

    def save_single_frame(self, filename="single_frame.jpg"):
        """
        Grabs a single frame, saves it, and then initiates the docTR-based 
        PDF creation process.
        """
        ret, frame = self.cap.read()
        if ret:
            cv2.imwrite(filename, frame)
            print(f"Frame saved as {filename}")
            # NEW: CALL THE NEW docTR FUNCTION HERE
            process_image_to_pdf(filename)
        else:
            print("Failed to grab frame")
        self.cap.release()

if __name__ == "__main__":
    cameras = list_cameras()
    if not cameras:
        exit(1)
    cam_index = int(input(f"Select camera index from {cameras}: "))
    cam = CameraManager(camera_index=cam_index)
    cam.show_live_feed()