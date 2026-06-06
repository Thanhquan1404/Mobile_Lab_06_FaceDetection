import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Image,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Text,
  Dimensions,
  Modal,
  SafeAreaView,
} from 'react-native';
import { CameraView, useCameraPermissions, CameraType } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';
import { Svg, Rect } from 'react-native-svg';

const { width: screenWidth } = Dimensions.get('window');
const API_URL = 'http://192.168.1.177:5000/detect'; // Thay bằng IP backend

export default function App() {
  // Camera ref & state
  const cameraRef = useRef<CameraView>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [cameraVisible, setCameraVisible] = useState(false);
  const [facing, setFacing] = useState<CameraType>('back');

  // Image state
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [faces, setFaces] = useState<Array<[number, number, number, number]>>([]);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });

  // Kiểm tra quyền thư viện khi mount
  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Lỗi', 'Cần cấp quyền truy cập thư viện ảnh');
      }
    })();
  }, []);

  // Chụp ảnh bằng camera
  const takePicture = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
      });
      if (photo?.uri) {
        setImageUri(photo.uri);
        setCameraVisible(false);
        setFaces([]);
        Image.getSize(photo.uri, (width, height) => {
          setImageSize({ width, height });
        });
      }
    } catch (error) {
      Alert.alert('Lỗi', 'Không thể chụp ảnh, vui lòng thử lại');
      console.error(error);
    }
  };

  // Chọn ảnh từ thư viện (dùng image picker)
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const uri = result.assets[0].uri;
      setImageUri(uri);
      setFaces([]);
      Image.getSize(uri, (width, height) => {
        setImageSize({ width, height });
      });
    }
  };

  // Gửi ảnh sang backend detect
  const detectFaces = async () => {
    if (!imageUri) {
      Alert.alert('Lỗi', 'Hãy chọn hoặc chụp ảnh trước');
      return;
    }
    setLoading(true);
    try {
      // Đọc file ảnh thành base64
      const base64 = await FileSystem.readAsStringAsync(imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Gửi JSON
      const response = await axios.post(API_URL, {
        image_base64: base64,
      }, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 10000,
      });
      setFaces(response.data.faces || []);
    } catch (error) {
      console.error(error);
      Alert.alert('Lỗi', 'Không thể kết nối đến server hoặc xử lý ảnh.');
    } finally {
      setLoading(false);
    }
  };

  // Tính toán kích thước khung theo tỷ lệ hiển thị
  const getScaledRect = (face: [number, number, number, number]) => {
    const [x, y, w, h] = face;
    const scaleX = screenWidth / imageSize.width;
    const scaleY = (screenWidth * (imageSize.height / imageSize.width)) / imageSize.height;
    return {
      x: x * scaleX,
      y: y * scaleY,
      width: w * scaleX,
      height: h * scaleY,
    };
  };

  // Màn hình camera riêng (Modal)
  const renderCameraModal = () => (
    <Modal visible={cameraVisible} animationType="slide">
      <SafeAreaView style={styles.cameraContainer}>
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFillObject}
          facing={facing}
          mode="picture"
        />
        <View style={styles.cameraControls}>
          <TouchableOpacity
            style={styles.closeCameraBtn}
            onPress={() => setCameraVisible(false)}
          >
            <Text style={styles.btnText}>Đóng</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.captureBtn} onPress={takePicture}>
            <View style={styles.captureInner} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.flipBtn}
            onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
          >
            <Text style={styles.btnText}>Flip</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );

  // Giao diện chính
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Face Detection</Text>
      </View>

      <View style={styles.buttonGroup}>
        <TouchableOpacity style={styles.btn} onPress={() => setCameraVisible(true)}>
          <Text style={styles.btnText}>📸 Chụp ảnh</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btn} onPress={pickImage}>
          <Text style={styles.btnText}>📁 Chọn ảnh</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.imageContainer}>
        {imageUri && (
          <View>
            <Image
              source={{ uri: imageUri }}
              style={{
                width: screenWidth,
                height: (imageSize.height / imageSize.width) * screenWidth,
              }}
              resizeMode="contain"
            />
            <Svg
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: screenWidth,
                height: (imageSize.height / imageSize.width) * screenWidth,
              }}
            >
              {faces.map((face, idx) => {
                const { x, y, width, height } = getScaledRect(face);
                return (
                  <Rect
                    key={idx}
                    x={x}
                    y={y}
                    width={width}
                    height={height}
                    stroke="lime"
                    strokeWidth={3}
                    fill="none"
                  />
                );
              })}
            </Svg>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[styles.btnDetect, { backgroundColor: loading ? '#aaa' : '#2e8b57' }]}
        onPress={detectFaces}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.btnText}>🔍 Nhận diện khuôn mặt</Text>
        )}
      </TouchableOpacity>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Số khuôn mặt: {faces.length}</Text>
      </View>

      {renderCameraModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a4d6e',
    paddingTop: 50,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
  },
  buttonGroup: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 20,
    marginBottom: 20,
  },
  btn: {
    backgroundColor: '#e71fd3',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 30,
    elevation: 3,
  },
  btnDetect: {
    marginHorizontal: 20,
    marginTop: 20,
    paddingVertical: 12,
    borderRadius: 30,
    alignItems: 'center',
  },
  btnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  imageContainer: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  footer: {
    padding: 10,
    alignItems: 'center',
  },
  footerText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  cameraControls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  closeCameraBtn: {
    backgroundColor: '#ff4444',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 30,
  },
  captureBtn: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fbbf24',
  },
  flipBtn: {
    backgroundColor: '#1e88e5',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 30,
  },
});