# Three-Part Handheld — Three.js Object Study

基于 11 张多视角实拍照片制作的程序化 Three.js 设备模型，包含显示主机、青色左控制器和红色右控制器三个独立部件。

- [在线体验](https://cnyaos.github.io/switch-exploded-threejs/)
- [本轮执行日志](./EXECUTION_LOG_2026-07-15.md)

## 功能

- 装配 / 分解动画：先沿滑轨方向解锁，再横向展示三个部件
- 独立屏幕、边框、滑轨、摇杆、按键、肩键、支架、散热孔和背面标识
- 塑料、橡胶、玻璃和金属的独立 PBR 材质响应
- 鼠标 / 触控旋转、缩放、自动旋转和视角复位
- 桌面与移动端响应式布局

## 运行

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
npm run preview
```

## 验证基线

- 60,240 triangles
- 83 meshes
- 85 draw calls
- 1280×720 实测约 120 FPS（60 FPS 目标）
- 390×844 移动端视口通过浏览器验证

详细的参考图评估、ObjectSculptSpec 和逐阶段视觉证据位于 `sculpt/`。
