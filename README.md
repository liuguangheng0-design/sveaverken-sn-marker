# 斯维垦 UOP 增强脚本

固定安装与自动更新页：

https://liuguangheng0-design.github.io/sveaverken-sn-marker/

脚本地址：

https://liuguangheng0-design.github.io/sveaverken-sn-marker/sveaverken-sn-marker.user.js

从 v1.0.85 起，脚本包含 `@updateURL` 和 `@downloadURL`，后续发布更高版本后，篡改猴可自动检查更新。

## 首次迁移

较早安装的版本没有自动更新地址，请先打开安装页手动安装一次 v1.0.85。此后无需再次手动迁移。

## 发布新版本

1. 更新脚本头部的 `@version`。
2. 更新 `SCRIPT_VERSION`。
3. 更新 `update.html` 中的版本号和更新说明。
4. 以相同文件名上传覆盖 `sveaverken-sn-marker.user.js`。
