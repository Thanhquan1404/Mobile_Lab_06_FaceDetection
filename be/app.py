import numpy as np
import cv2
from flask import Flask, request, jsonify
from flask_cors import CORS
import base64
import os

app = Flask(__name__)
CORS(app)

face_cascade = cv2.CascadeClassifier(
    cv2.data.haarcascades + 'haarcascade_frontalface_default.xml'
)

@app.route('/detect', methods=['POST'])
def detect_faces():
    data = request.get_json()
    if not data or 'image_base64' not in data:
        return jsonify({'error': 'No image_base64 provided'}), 400

    try:
        img_data = base64.b64decode(data['image_base64'])
        np_arr = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

        if img is None:
            return jsonify({'error': 'Invalid image data'}), 400

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30))

        # Xử lý trường hợp faces là tuple hoặc numpy array
        if isinstance(faces, tuple):
            # Nếu là tuple, lấy phần tử đầu tiên (thường là numpy array)
            faces = faces[0] if len(faces) > 0 else np.empty((0, 4))
        # Chuyển đổi an toàn sang list
        if hasattr(faces, 'tolist'):
            boxes = faces.tolist()
        else:
            boxes = list(faces)

        return jsonify({'faces': boxes})
    except Exception as e:
        print("Lỗi xử lý:", e)
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)