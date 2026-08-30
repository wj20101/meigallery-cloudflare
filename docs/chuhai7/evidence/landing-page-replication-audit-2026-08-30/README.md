# CHUHAI7 落地页复刻审计板证据清单

> 采集与上传日期：2026-08-30
>
> 使用范围：内部产品研究、设计和技术验收
>
> Figma：[CHUHAI7 落地页复刻审计板](https://www.figma.com/design/2qw07O3c16Ki1fhVBFkM9K?node-id=2-2)

## 1. 上传状态

- 用户已明确确认将 12 张可能包含 Pixel ID、域名和页面配置的后台截图上传至其有权控制的上述 Figma 文件，并接受 Figma 第三方存储风险。
- 12/12 张截图均已作为独立 `IMAGE` 填充写入预定槽位。
- 12 个“原始截图待授权上传”提示均已移除。
- Section `2:2` 最终整板截图已完成目检，未发现空槽、错位或明显裁切。
- 截图只用于内部研究，不进入公开模板、发布制品或营销素材。

## 2. 截图与 Figma 槽位映射

| # | 本地文件 | Figma 槽位 | 审计步骤 |
| ---: | --- | --- | --- |
| 1 | `01-list.jpg` | `6:2` | 落地页列表 |
| 2 | `02-template-library.jpg` | `6:7` | 模板库 |
| 3 | `03-editor-empty.jpg` | `8:2` | 空白编辑器 |
| 4 | `04-editor-button-properties.jpg` | `8:7` | 按钮组件属性 |
| 5 | `05-editor-form-properties.jpg` | `10:2` | 表单组件属性 |
| 6 | `06-editor-finished-download.jpg` | `10:7` | 成品下载页 |
| 7 | `07-form-management.jpg` | `12:2` | 表单管理 |
| 8 | `08-page-stats.jpg` | `12:7` | 页面统计 |
| 9 | `09-pixel-settings.jpg` | `14:2` | Pixel 设置 |
| 10 | `10-pixel-event-list.jpg` | `14:7` | Pixel 事件列表 |
| 11 | `11-public-domain-menu.jpg` | `16:2` | 公共域名菜单 |
| 12 | `12-qr-domain.jpg` | `16:7` | 二维码域名 |

## 3. 验证结果

```text
uploaded_count=12
remaining_pending_labels=0
scale_mode=FILL
section=2:2
page=0:1
```

每个槽位的比例均按原截图比例预先设置，因此 `FILL` 未产生可见的比例裁切。后续如替换截图，必须重新核对槽位比例和整板视觉结果。
