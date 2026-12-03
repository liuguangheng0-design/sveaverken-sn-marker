# 斯维垦 UOP 增强脚本

当前版本：v1.1.2

- v1.1.2：设备访问标记每天中国时间 08:30 自动清除；设备详情页点击“异常列表”时通过返回箭头快速刷新；视频质量与网络延迟面板仅在远程控制页运行。

- v1.1.1：正式定版，移除篡改猴菜单中的四个冗余快捷命令，页面内控件和访问标记逻辑保持不变。

- v1.0.113：移除篡改猴菜单中的四个冗余快捷命令，页面内控件和访问标记逻辑保持不变。
- v1.0.112：访问标记改为读取完整异常设备列表；翻页不再误删其他页记录；多标签页写入前合并最新数据；异常列表每 15 秒校准，接口失败时保留标记。

## 推荐安装地址（国内可直连）

https://cdn.jsdelivr.net/gh/liuguangheng0-design/sveaverken-sn-marker@main/sveaverken-sn-marker.user.js

## GitHub Pages 备用

安装页：

https://liuguangheng0-design.github.io/sveaverken-sn-marker/

脚本地址：

https://liuguangheng0-design.github.io/sveaverken-sn-marker/sveaverken-sn-marker.user.js

脚本的 `@updateURL` 和 `@downloadURL` 使用 jsDelivr 的 `@main` 地址。发布更高版本后，篡改猴可正常检查到更新。

## 首次安装

打开推荐安装地址，在篡改猴安装页确认安装。旧版用户如果自动更新尚未生效，手动安装一次 v1.1.2；以后可通过篡改猴检查更新。

## 内置 SSH 终端（v1.0.99）

SSH 终端已经内置到 `sveaverken-sn-marker.user.js`，不需要再安装第二个脚本，也不需要手动填写中转地址、令牌、用户名或设备主机。

1. 打开 UOP 设备详情页。
2. 点击右下角“网页终端”。
3. 首次使用点击“选择密钥并连接”，在浏览器文件选择器中选择无口令 RSA 私钥。
4. 以后直接点击“下次直接连接”。
5. 需要更换密钥时，点击不显眼的“更换密钥”。

私钥只在浏览器文件选择器中选择，并保存在 Tampermonkey 本地存储和浏览器内存中，不写入页面正文、`localStorage` 或日志。如果开启了 Tampermonkey 云同步，请确认是否希望同步该私钥。

连接时，脚本会识别当前设备 SN、调用 UOP 开端口接口，再通过内置安全中转连接设备 SSH。连接结果取决于 UOP 开端口接口、内置中转服务和设备 SSH 是否可用。

## 功能开关

脚本顶部的 `FEATURE_FLAGS` 可以逐项开启或关闭功能。SSH 终端对应：

```js
webTerminal: true
```

关闭后终端界面、配置入口和相关操作都会停止。其他功能开关见安装页。

## 回滚

v1.0.113 备份：

https://cdn.jsdelivr.net/gh/liuguangheng0-design/sveaverken-sn-marker@main/sveaverken-sn-marker-v1.0.113.user.js

## 发布新版本

1. 更新脚本头部的 `@version`。
2. 更新 `SCRIPT_VERSION`。
3. 更新 `index.html`、`update.html` 和本文件的版本号。
4. 以相同文件名上传覆盖 `sveaverken-sn-marker.user.js`。
5. 生成新的 `SHA256-v版本号.txt` 和上一版备份脚本。
6. 推送后刷新 jsDelivr 的 `@main` 缓存。
