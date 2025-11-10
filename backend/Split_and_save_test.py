import cv2
import numpy as np
from PIL import Image

# Load photo of open book
img = cv2.imread('captured_frame.jpg')
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

edges = cv2.Canny(gray, 50, 150, apertureSize=3)

lines = cv2.HoughLinesP(edges, 1, np.pi / 180, threshold=200,
                        minLineLength=gray.shape[0] * 0.5,
                        maxLineGap=20)


h, w, = gray.shape
center_x = w // 2
best_line_x = center_x

if lines is not None:
    best_dist = 10**9
    for l in lines:
        x1, y1, x2, y2 = l[0]
        if abs(x1 - x2) < 20:
            line_x = (x1 + x2) // 2
            d = abs(center_x - line_x)
            if d < best_dist:
                best_dist = d
                best_line_x = line_x

left_page = img[:, :best_line_x]
right_page = img[:, best_line_x:]

cv2.imwrite('left_page.jpg', left_page)
cv2.imwrite('right_page.jpg', right_page)

images = [
    Image.open("left_page.jpg").convert("RGB"), 
    Image.open("right_page.jpg").convert("RGB")
]

images[0].save("output_split.pdf", save_all=True, append_images=[images[1]])