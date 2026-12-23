# Currency Converter (Alfred 6 UI)

使用 Alfred 6 原生 **Alfred UI Toolkit** 构建的高颜值实时汇率换算面板，支持 **36 种全球主流货币**、**多币种实时对照榜单**、**30 天 ECB 汇率走势曲线图**与**智能算式输入**。

![Currency Converter 预览](./assets/screenshot.png)

## 环境要求

- macOS
- Alfred 6（支持 Alfred UI Toolkit）
- Node.js 18+（零第三方依赖）

## 安装

### 方式一：直接下载安装（推荐）

前往 [Releases](https://github.com/gp0119/alfred-currency-converter/releases/latest) 下载 `alfred-currency-converter.alfredworkflow`，双击即可导入 Alfred 使用。

### 方式二：源码软链接安装（适合开发调试）

将仓库克隆到本地，并软链接到 Alfred 的 workflows 目录：

```bash
git clone https://github.com/gp0119/alfred-currency-converter.git
ln -s "$(pwd)/alfred-currency-converter" "$HOME/Library/Application Support/Alfred/Alfred.alfredpreferences/workflows/alfred-currency-converter"
```

## 触发方式

- **关键词**：`cc`（可带参数，如 `cc 100 usd`、`cc $49.9`、`cc 500日元换美元`、`cc 199*3 eur cny`）
- **Universal Action**：在任意应用中选中价格文本（如 `$299.00`、`¥12000`），通过 Universal Action 直接唤起并自动解析币种与金额
- **Hotkey**：可在工作流中绑定自定义快捷键一键唤起

## 货币设置

点击搜索框旁的齿轮或按 `⌘,` 打开设置。可以从全部 36 种货币中选择默认源货币和目标货币。保存后，下次唤起时使用新的默认值，命令中指定的币种优先。

用 `+` 和 `−` 管理常用货币，拖动常用货币调整顺序。保存后，源货币和目标货币下拉菜单只显示常用货币。若列表为空，可从下拉菜单进入设置添加。右侧榜单和搜索也只显示常用货币，按相同顺序排列，并略过固定的对照币种。

首次打开时自动导入已有的 Alfred 货币偏好。要重置，请在面板中点击「恢复默认设置」并保存。触发关键词和自动粘贴仍在 Alfred 工作流中设置。

## 核心快捷键

- `↩`：复制换算结果并关闭窗口（可在配置中开启自动粘贴）
- `⌘⇧↩`：复制完整换算式（如 `100 USD = 670.73 CNY`）并关闭
- `⌘C` / `⌘⇧C`：仅复制数值 / 仅复制完整换算式（不关闭窗口）
- `⌘S`：一键互换源货币与目标货币
- `↑` / `↓`：在右侧多币种榜单中切换目标货币并实时更新 30 天走势图
- `⌘F`：搜索币种（支持代码、中文名、英文名及常见别名）
- `⌘L`：返回并聚焦金额输入框
- `⌘R`：强制刷新实时汇率与历史走势
- `⌘?`：查看快捷键与智能输入速查卡
