# 斯维垦 UOP 增强脚本

当前版本：v1.0.93

## 推荐安装地址（国内可直连）

https://cdn.jsdelivr.net/gh/liuguangheng0-design/sveaverken-sn-marker@89848a3/sveaverken-sn-marker.user.js

## GitHub Pages 备用

安装页：

https://liuguangheng0-design.github.io/sveaverken-sn-marker/

脚本地址：

https://liuguangheng0-design.github.io/sveaverken-sn-marker/sveaverken-sn-marker.user.js

从 v1.0.87 起，脚本的 `@updateURL` 和 `@downloadURL` 使用 jsDelivr 固定地址，后续发布更高版本后，篡改猴可自动检查更新。

## 首次安装

打开推荐安装地址，在篡改猴安装页确认安装。已经安装旧版的用户需要手动安装一次 v1.0.93；以后无需重复安装。

## 内置 SSH 终端（v1.0.93）

浏览器内 SSH 终端已经合并到 `sveaverken-sn-marker.user.js`，不需要再单独安装第二个脚本。

1. 打开 UOP 设备详情页。
2. 点击右下角“网页终端”。
3. 首次使用时配置 WSS 中转地址、中转令牌和 SSH 用户名。
4. 选择或粘贴无口令 RSA 私钥，然后连接。
5. 脚本会识别当前设备 SN、调用 UOP 开端口接口，再通过中转连接设备 SSH。

私钥只保存在 Tampermonkey 本地存储和当前浏览器内存中，不写入页面正文、`localStorage`、日志或中转服务器。如果开启了 Tampermonkey 云同步，请确认是否希望同步该私钥。

浏览器不能直接建立原始 TCP 连接，所以仍需自行部署 WebSocket ↔ TCP 中转服务。公网必须使用 `wss://`；真实设备连接还取决于 UOP 开端口接口和中转服务是否可用。

## 功能开关

脚本顶部的 `FEATURE_FLAGS` 可以逐项开启或关闭功能。SSH 终端对应：

```js
webTerminal: true
```

关闭后终端界面、配置入口和相关操作都会停止。其他功能开关见安装页。

## 发布新版本

1. 更新脚本头部的 `@version`。
2. 更新 `SCRIPT_VERSION`。
3. 更新 `index.html`、`update.html` 和本文件的版本号。
4. 以相同文件名上传覆盖 `sveaverken-sn-marker.user.js`。
5. 生成新的 `SHA256-v版本号.txt` 和上一版备份脚本。