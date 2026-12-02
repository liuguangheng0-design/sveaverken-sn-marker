# 斯维垦 UOP 增强脚本

当前版本：v1.0.89

## 推荐安装地址（国内可直连）

https://cdn.jsdelivr.net/gh/liuguangheng0-design/sveaverken-sn-marker@108f9e9e3816/sveaverken-sn-marker.user.js

## GitHub Pages 备用

安装页：

https://liuguangheng0-design.github.io/sveaverken-sn-marker/

脚本地址：

https://liuguangheng0-design.github.io/sveaverken-sn-marker/sveaverken-sn-marker.user.js

从 v1.0.87 起，脚本的 `@updateURL` 和 `@downloadURL` 使用 jsDelivr 固定地址，后续发布更高版本后，篡改猴可自动检查更新。

## 首次安装

打开推荐安装地址，在篡改猴安装页确认安装。已经安装旧版的用户需要手动安装一次 v1.0.89；以后无需重复安装。

## 发布新版本

1. 更新脚本头部的 `@version`。
2. 更新 `SCRIPT_VERSION`。
3. 更新 `update.html` 中的版本号和更新说明。
4. 以相同文件名上传覆盖 `sveaverken-sn-marker.user.js`。

安装按钮使用当前版本的固定提交地址，可立即获取对应版本；脚本内部的自动更新地址使用 `@latest` 通道，可能缓存数小时，但后续会自动生效。