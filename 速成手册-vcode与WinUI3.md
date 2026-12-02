# 速成手册：vcode 与 WinUI3 桌面客户端

> 用途：这两个项目在简历上属于你的「智维宝期间交付」。本文把两个项目压缩成**能像亲历者一样流畅讲**的材料：经历叙事 → 业务流程 → 开发流程 → 技术弹药库 → 数字锚点 → 追问应答 → 风险红线。
> 用法：先背「30 秒定位」和「必背数字锚点」，再通读经历叙事和业务流程；技术弹药库按被追问的深度现查；**风险红线务必看完，防穿帮比多背更重要**。
> 配套：更细的技术问答见 [面试问答.md](面试问答.md) 对应章节。

---

# 第一章 vcode：AI 编程 CLI 的国产化交付

## 1.1 30 秒定位（电梯陈述，必背）

> 「vcode 是公司做的 AI 编程 CLI 工具，形态和 Claude Code 一样——终端里对话式写代码。我的工作是对它做**国产化交付**：基于 Claude Code 的发布产物做逆向还原（48 万行 TypeScript、1433 个文件），在 HTTP 层拦截改写对官方 API 的请求、做 Anthropic → OpenAI 兼容接口的翻译，让它能跑国产模型（qwen/MiniMax 等）；自建服务端补齐它依赖的遥测/MCP 注册表/OAuth 端点；用 bun 做六平台单文件打包，一条 npm run auto 流水线 rsync 发布到 code.vlan.cn；再配了一个 React19 用户中心管充值和 API Key。**2 周从改造到上线**；改造原则是**最小可审计变更**——行为变更全挂开关，默认关闭时与原版一致。简单说：**Claude Code 是引擎，我做的是让它在国内可用、可计费、可分发的全部外围工程**。」

## 1.2 背景与经历叙事（时间线，按这个顺序讲）

**背景（为什么做）**：Claude Code 官方版国内用不了——账号、网络、付费三座大山。公司决策：拿它做底子做自己的 AI 编程工具，模型用国产（DashScope 的 qwen 系列），面向内部和客户发行。我的任务是把这条路打通。

**阶段一：逆向还原（了解家底）**
- 拿到的是发布产物（混淆后的 JS bundle）+ **官方遗留的 source maps**，用 source maps 还原出源码树：48 万行 TS、1433 个文件。
- 还原后目录结构完整可信：`src/ink/`（终端渲染器）、`src/bridge/`（REPL 桥接）、`src/migrations/`（模型迁移）、`src/commands/`（斜杠命令）等。
- 一个佐证细节：`src/migrations/` 里有 `migrateSonnet45ToSonnet46`、`migrateFennecToOpus` 这类**模型代际迁移文件**，说明这是 Anthropic 官方演进代码，不是第三方魔改。

**阶段二：协议层改造（核心工作，简历叫「HTTP 层拦截改写」）**
- 通读源码定位到 API 请求构造层，做 **HTTP 层拦截改写**：对官方 API 的请求在构造时改写 baseURL、鉴权头，再写协议翻译：`anthropicParamsToOpenAIBody`，把 Anthropic 协议翻成 OpenAI 兼容协议（具体五组映射见弹药库）。
- 加一个 env 开关 `CLAUDE_CODE_USE_OPENAI_COMPAT=1`，开关联动整条翻译路径——免费版用户只要在 `.vcode/settings.local.json` 里配 DashScope 的 URL + Key + 模型名就能跑 qwen-plus，不动核心代码。

**阶段三：自建服务端（补齐依赖）**
- CLI 运行时会打一批 Anthropic 专属端点（遥测、MCP 注册表、OAuth），国产环境没有这些后端。写了 **my-server（Node，8788 端口）**补齐：`/api/event_logging/batch`（遥测接收器）、`/mcp-registry/v0/servers`（MCP 注册表）、反馈、metrics、OAuth blob。
- VIP 版走 **llm.vlan.cn 网关**：网关侧承担对话流式转发和计费，CLI 侧 `models/self` 端点下发可用模型清单。

**阶段四：发布体系**
- `bun build --compile` 出 **6 个平台**的单文件可执行（免装 Node 运行时）。
- 发布流水线就是一条 `npm run auto`：build → md5 校验 → zip → cp → rsync/ssh 推到 **10.0.8.204 服务器**的 ~/vcode → 挂到 **code.vlan.cn** 分发下载。

**阶段五：用户中心（商业化配套）**
- React19 写的用户中心：消费看板、钱包充值、API Key 管理、个人设置，`/ai-fobj/api/` 接口前缀，中英双语。
- 登录链路：CLI 里弹设备码 → 用户在网页输码 → CLI 侧 **SSE 长连接**等结果（102 pending / 200 成功 / 408 超时三态）；网页端支持微信扫码，扫码结果用 postMessage 传回父页（有 TRUSTED_ORIGIN 校验）。

## 1.3 业务流程（用户视角，两条线）

**免费版（个人用户）**：
1. 下载 CLI，项目根目录建 `.vcode/settings.local.json`；
2. 配四个 env：`CLAUDE_CODE_USE_OPENAI_COMPAT=1`、`ANTHROPIC_BASE_URL`（DashScope compatible-mode 地址）、`ANTHROPIC_API_KEY`（自己的 DashScope key）、`ANTHROPIC_MODEL`（如 qwen-plus，可加 CUSTOM_MODEL_OPTION 系列让模型出现在选择器里）；
3. 直接在终端用，费用走用户自己的 DashScope 账号。

**VIP 版（公司客户）**：
1. 去 code.vlan.cn 下载对应平台的单文件；
2. 网页注册 → 用户中心充值钱包 / 生成 API Key；
3. CLI 里走设备码登录（网页输码 → 微信扫码也行），SSE 长连接拿到登录态；
4. 对话流量全部路由到 llm.vlan.cn 网关，按量计费，`models/self` 决定他能看到哪些模型；
5. 用 CLI 内的斜杠命令干活：/commit、/review、/security-review、/ultraplan 等。

**CLI 内一日的使用流程**：进项目 → REPL 对话（ink 渲染差异高亮、流式输出）→ AI 提议改文件 → 用户批准 → 跑命令看结果 → `/commit` 提交。遇到复杂任务用 /ultraplan 先出计划。

## 1.4 开发流程（我怎么干活）

1. **先逆向后动手**：改任何东西之前先在还原出的源码树里读通对应模块，保证改动点选得准（比如协议层只动请求构造和响应解析，不碰 agent 循环）。
2. **开关式改造**：所有行为变更挂 env 开关，默认关闭时行为和原版一致——降低回归面。
3. **服务端最小实现**：my-server 只实现 CLI 实际会调的端点，先抓 CLI 的请求日志确定清单，不做多余功能（BFF 思路）。
4. **发布自动化**：六平台打包 + 校验 + 分发全部收进 `npm run auto` 一条命令，发布不靠人记步骤。
5. **契约对齐**：用户中心和网关的接口以 `/ai-fobj/api/` 契约先行，前后端（我和同事）按契约并行。

## 1.5 技术弹药库（被追问时展开）

### 协议翻译 `anthropicParamsToOpenAIBody`（必问，背熟五组映射）

| Anthropic 侧 | OpenAI 兼容侧 |
|---|---|
| `system` 顶层参数 | 一条 `role:'system'` 消息塞进 messages |
| `tool_use` / `tool_result` 内容块 | `tool_calls` + `role:'tool'` 消息 |
| `stop_sequences` | `stop` |
| `output_format` | `response_format` |
| header `x-api-key` | header `Authorization: Bearer` |

再补一句：响应侧反向翻译（OpenAI 的 choices/tool_calls → Anthropic 的 content block），agent 循环完全无感。

**简历口径与实答对照（红线）**：简历写的是「**HTTP 层拦截改写对官方 API 的请求，对接 OpenAI 兼容协议，完成 SSE 流式改造**」。被追问时按两层展开：
1. **HTTP 层拦截** = 兼容客户端在请求构造层拦截改写对官方 API 的请求——换 baseURL、鉴权头（x-api-key→Bearer）、协议体（anthropicParamsToOpenAIBody + applyOpenAICompatibleDefaults）；
2. **SSE 流式** = 登录结果长连接（CLI 侧 extractSsePayloads 三态分帧）+ 对话流式输出由 llm.vlan.cn 网关承担。

**别说成「我在 CLI 里把对话流改成了 SSE」**——CLI 侧兼容翻译层对 stream 是显式拒绝（抛 NotFoundError），流式在网关侧。

### ink 终端渲染器（体现源码理解深度）
- `src/ink/` 是完整自研的终端 UI 渲染器：reconciler（diff 虚拟组件树）+ renderer（ANSI 输出）+ output 管理，思想对标 React 在终端里的实现（React 的 fiber 思路）。
- 用途：REPL 的流式输出、diff 高亮、spinner、菜单选择全是它画的。**口径：读透了、能讲清原理，别声称改过它内部**。

### SSE 设备码登录状态机（三态背死）
- CLI 侧发起后挂一条 SSE 长连接：**102 = 等待用户在网页输码（pending）、200 = 登录成功（返回凭据）、408 = 超时（要求重新发起）**。
- 这就是简历「SSE 流式改造」在 CLI 侧的落点：`waitForDeviceLogin` / `extractSsePayloads`，按空行分帧解析 event-stream。
- 网页端微信扫码：扫码页 postMessage 把结果传回父页，父页校验 `TRUSTED_ORIGIN` 白名单再处理——防恶意页面伪造来源。

### my-server 端点清单（8788 端口）
- `/api/event_logging/batch`——CLI 遥测批量上报的接收器；
- `/mcp-registry/v0/servers`——MCP 服务器注册表（CLI 的 MCP 发现走这里）；
- 反馈提交、metrics、OAuth blob 存取。
- 定位一句话：**给 CLI 补齐它以为存在的基础设施，Node 轻量胶水服务，BFF 性质**。

### 打包与发布
- `bun build --compile`：TS 直接编译成带运行时的单文件可执行，**六平台矩阵（背精确名）**：`win-x64`、`mac-x64`、`mac-arm`、`linux-x64`、`linux-arm`、`linux-x64-baseline`——简历口径「win-x64 / mac x64+ARM / linux x64+ARM+baseline」；单文件的好处是客户免装 Node。
- `npm run auto`：build → md5 → zip → cp → rsync/ssh → 10.0.8.204 ~/vcode → code.vlan.cn。

### 其他可以抛的细节（体现全链路掌握）
- `src/bridge/`：replBridge（REPL 与 agent 的桥）、trustedDevice（设备信任）、jwtUtils、workSecret、peerSessions（对等会话）。
- `shims/`：7 个 native shim（如 ant-computer-use-mcp、url-handler-napi），原生模块在打包后的替代实现。
- `tray_service_manager.c`：托盘常驻服务的 C 实现。
- `src/memdir/`：记忆系统（跨会话持久化项目上下文）。
- `src/commands/`：advisor、brief、commit、review、security-review、ultraplan 等斜杠命令。

## 1.6 必背数字锚点

| 数字 | 含义 |
|---|---|
| **48 万行 / 1433 文件** | 逆向还原的源码规模 |
| **6 平台** | bun compile 打包目标 |
| **8788** | my-server 端口 |
| **102 / 200 / 408** | SSE 设备码登录三态 |
| **qwen-plus** | 免费版默认模型（DashScope compatible-mode） |
| **10.0.8.204 / ~/vcode / npm run auto** | VIP 发布服务器与命令 |
| **code.vlan.cn / llm.vlan.cn** | 分发站 / LLM 网关域名 |
| **/ai-fobj/api/** | 用户中心接口前缀 |
| **CLAUDE_CODE_USE_OPENAI_COMPAT=1** | 兼容模式总开关 |

## 1.7 高频追问应答

**Q：Claude Code 是别人的，你到底做了什么？**
A：我做的是让它在国内可用的全部外围工程——逆向还原搞清它的运行机制、协议翻译接国产模型、自建服务端补齐它依赖的基础设施、六平台打包和自动发布、用户中心商业化配套。引擎不是我的，但「引擎之外的一切」是我的。

**Q：为什么能还原出 48 万行源码？是破解吗？**
A：不是破解，官方发布产物里**带着 source maps**，等于官方自己留了地图，我按图还原。还原的价值是让后续所有改造都有据可依，而不是在混淆代码上盲改。

**Q：协议翻译具体怎么翻？（必问，背 1.5 的表）**
A：五组映射——system 顶层参数变 system 消息、tool_use/tool_result 变 tool_calls 和 role:'tool'、stop_sequences 变 stop、output_format 变 response_format、x-api-key 变 Bearer。响应侧反着翻回来，agent 循环无感。

**Q：流式输出是怎么做的？**
A：对话流式由 llm.vlan.cn 网关承担转发，CLI 侧我做的部分是协议翻译；真正的 SSE 长连接在登录链路——设备码登录的 102/200/408 三态就是 SSE。

**Q：为什么免费版选 DashScope？**
A：它有 OpenAI 兼容模式，翻译层一套代码就能接，且 qwen 系列在国内可用性和价格都合适。用户拿自己的 key，费用自理，我们零成本提供能力。

**Q：怎么保证改原版代码不引入回归？**
A：开关式改造——`CLAUDE_CODE_USE_OPENAI_COMPAT` 默认关，关着的时候行为和原版一致；改动点收敛在协议构造和响应解析两处，不碰 agent 循环和工具执行。

**Q：六平台打包有什么坑？**
A：原生模块最麻烦——有些依赖带 native binding，bun compile 打单文件后跑不起来，所以有 shims/ 目录，7 个原生模块用纯 JS/替代实现垫掉（比如 url-handler、computer-use 的 MCP）。

## 1.8 分工清单：哪些 AI 做的，哪些我做的（防穿帮核心）

**总模式一句话**：「这个项目本身就是 AI 编程工具，我们 dogfooding——**用 vcode 开发 vcode**。我出架构、契约和验收，AI 出代码实现。」

| 工作 | 谁做的 | 面试怎么说 |
|---|---|---|
| 逆向还原**路线选择**（source maps 而非反混淆） | **我** | 「技术路线我选的——官方发布产物自带 source maps，合法还原，没必要破解」 |
| 协议翻译**五组映射的设计**（Anthropic→OpenAI 契约） | **我** | 「映射表是我定的，这是整个改造的核心资产，AI 按表实现」 |
| 改动点**边界**（只动协议构造/响应解析，不碰 agent 循环） | **我** | 「改动边界我划的：开关式、收敛两处、默认行为不变」 |
| my-server **端点清单的确定** | **我** | 「我抓 CLI 的请求日志，确定它真依赖哪些端点，只补缺的」 |
| 发布流水线**设计**（build→md5→zip→rsync 一条命令） | **我** | 「流水线是我设计的，目标是发布不靠人记步骤」 |
| 用户中心**接口契约**（/ai-fobj/api/ 契约文档） | **我** | 「契约先行入库，我和后端按契约并行开发」 |
| 免费版/VIP 版**全链路验收走查** | **我** | 「每条链路我自己走一遍才算交付」 |
| 翻译函数 `anthropicParamsToOpenAIBody` 的**代码实现** | AI 结对 | 「实现是 AI 结对写的，我出映射表 + 设计边界用例验证」 |
| my-server 各端点的**代码实现** | AI 结对 | 「Node 胶水代码 AI 写，我按抓包行为逐条验收」 |
| 用户中心 React19 **页面代码** | AI 结对 | 「页面代码 AI 写，交互设计和状态结构我定」 |
| shims/ 7 个原生垫片**实现** | AI 结对 | 「AI 写、我出六平台跑通验证」 |
| ink 渲染器等原版代码 | **都不是** | 「那是 Anthropic 官方代码，我只读透、不改」 |

**被追问「某段代码为什么这么写」时的答法**：答**设计意图**（映射规则、端点契约、验收标准是我定的），不假装记得每行实现——「具体实现是 AI 结对的，但为什么这么设计我可以讲清楚」。

## 1.9 风险红线（防穿帮，必读）

1. **别说「我写了 Claude Code」「我从零做了个 AI CLI」**。统一口径：「基于 Claude Code 的国产化 fork 交付」。说「自研」仅限：协议翻译层、my-server、发布流水线、用户中心。
2. **逆向部分强调 source maps**——这是官方遗留的合法还原路径，别描述成破解混淆（会被追问反混淆细节，一追就穿）。
3. **流式口径**：「登录链路 SSE + 对话流式由网关承担，CLI 侧做协议翻译」。简历上「SSE 流式改造」就指这个。
4. **ink 渲染器**：说「还原后读透了，能讲 reconcile → ANSI 输出的原理」；别说「我重写了它」。
5. **别背 DashScope API Key**：README 里有真实 key（sk-fec8…），面试时绝不提具体 key，说「用户配自己的 key」。
6. **时间**：别编具体月份。说「入职智维宝后的一段时间交付，和 SD-WAN、ERP 并行」。
7. **模型迁移文件的细节**（migrateFennecToOpus）只有在被问「怎么证明是官方代码」时才抛，主动抛反而显刻意。

---

# 第二章 WinUI3 桌面客户端（Vlan-new）

## 2.1 30 秒定位（电梯陈述，必背）

> 「这是 VLAN.CN——我们 SD-WAN 组网 SaaS——的 Windows 桌面客户端，技术栈 C# + WinUI3。项目起因是旧客户端用 Tauri2（WebView2 壳 + Vue3 前端 + Rust 业务层），内存、启动速度和系统集成都不理想。我用 WinUI3 原生把它在 Windows 上的全部业务行为重写了一遍：最大的挑战是 WinUI3 没有 Vue3 那套响应式，所以我在 C# 里**自研了一个响应式引擎**（Ref/Computed/Effect/Scheduler，对标 Vue3 的依赖收集和批量调度），配 13 个自研基础组件和 19 个 Store（Pinia 理念），UI 做到和旧版像素级对齐。底层对接 n2n edge 引擎子进程，UDP 环回控制面，装机走 NSIS 双架构安装包，带崩溃自愈和自更新。」

## 2.2 背景与经历叙事（时间线，按这个顺序讲）

**背景（为什么做）**：旧客户端 dnet-thin-app 是 Tauri2 三层（WebView2 + Vue3 + Rust 业务 + 外置 edge 引擎），Windows 上的问题是：WebView2 壳内存大、启动慢、系统集成浅（托盘/自启动/TAP 驱动安装都别扭）。决策：Windows 端用 C# + WinUI3 原生重写，行为 1:1 对齐旧版。

**核心架构决策（先讲这个，显得是架构者）**：
- WinUI3 原生没有声明式响应式，而我是前端出身——干脆**把 Vue3 的响应式架构移植进 C#**：自研 `src/Reactive/` 引擎（8 个文件），映射表：`ref`→`Ref<T>`、`reactive`→`Reactive<T>`（属性变更拦截）、`computed`→`Computed<T>`（惰性+缓存失效）、`watchEffect`→`Effect`（依赖收集核心）、`nextTick`→`Scheduler.NextTick`（微任务合并批量刷新）、`watch`→`Watch()`。
- Pinia 映射：`defineStore`→Store 工厂、`$patch`→`Update(Action)`、`storeToRefs`→`UseStore(store)` 订阅钩子。19 个 Store 逐一落位。
- 组件库：`src/Components/` 下 13 个 V 系列控件（VButton/VDialog/VInput/VSelect/VToast/VConfirmDialog…），对标 PrimeVue + Tailwind 的语义。

**开发节奏（轮次驱动）**：
- 项目用 **TODO 轮次**推进：R0–R17 计划 → R0-R20 → R21-R70 → R71 收尾，每个里程碑交付可运行文件路径 + 提交 push。
- AGENTS.md 定了四条硬约束：每里程碑给可运行文件、完成后 push、**所有 UI 与旧版 vlan-old 像素级对齐**、用固定测试账号验收。
- 验收：**testcase/ 15 个测试域文档**（00 总览 + 01 启动登录 ~ 14 安装部署），每域列断言清单；响应式引擎有 **41 个 xUnit 单测**。

**交付形态**：
- dotnet publish 出 **x64 + arm64 双架构**，NSIS 打包（installer.nsi），非商店分发（WindowsPackageType=None）。
- 安装包里带全套引擎资产：edge.exe、nping TUI、tap-win64/tap-arm64 驱动、rename_tap.vbs。
- native/UpdateBridge.c：C 桥接做应用自更新。

## 2.3 业务流程（用户视角，一条主链）

1. **启动**：Splash 自检（引擎文件/驱动/配置完整性）→ 单实例守卫 → 登录页（密码登录 / 微信扫码 / 历史账号 / 自动登录 / 可改服务器地址）。
2. **首页·虚拟网管理**：组列表 → 创建/编辑/删除/退出组（图标选择、成员节点管理弹窗）。
3. **组详情**（DnetList 12 个页面）：节点列表 → 点「连接」→ 拉起 **edge.exe 子进程**加入虚拟网 → 节点状态实时刷新（UDP 事件推送）→ 节点详情、相对 IP、网络拓扑图、nping 测速、首次加入向导。
4. **我的设备**：设备列表、远程连接/断开别的机器。
5. **AnyScp 远程传输**（11 个页面）：主机/分组管理 → SSH/SFTP 连远端 → 文件传输、**终端（xterm + tmux 会话）**、甚至能在终端里唤起 Vcode（AI CLI）。
6. **支付计费**：套餐购买（支付宝/微信扫码，二维码临时文件 `%TEMP%\vlan-wechat-pay-qr.png`）、兑换码、到期锁定（EXPIRED 账号禁连）、标题栏计费胶囊。
7. **设置中心（14 页）+ 诊断**：通用/引擎/路由/ARP/Nping/事件/自检/API 日志/UDP 日志；路由表、ARP 表实时查看，内存监控。
8. **更新与自愈**：应用自更新（UpdateBridge）+ 引擎更新（EdgeUpdate）；崩溃后 **RegisterApplicationRestart 自愈**（60 秒门槛），另有看门狗服务、每日定时重启、睡眠唤醒恢复。

## 2.4 开发流程（我怎么干活）

1. **轮次规划**：每轮 TODO 文件列目标 → AI 结对实现 → 里程碑产出可运行文件 → 按 testcase 域文档逐条人工验收 → push。
2. **像素级对齐验收**：新旧客户端并排跑，UI 断言按 testcase 文档来；缩放 100% 为基准，125%/150% 各一轮冒烟，深浅主题各一轮 P0。
3. **门禁**：响应式引擎 41 个 xUnit 单测必须绿；构建先过类型检查。
4. **账号矩阵**：ACC-A 主测（建组）、ACC-B 协作（异机加组）、ACC-C 到期号（验证锁定）、ACC-D 新号（空数据）；GRP-X 标准组（1 OVC + 1 OVR + Windows 节点 + 非 Windows 节点）。
5. **故障注入**：Fiddler/mitmproxy 模拟 API 错误/超时/慢响应；断网用禁网卡/防火墙/拔线；taskkill edge.exe 验证引擎崩溃恢复。

## 2.5 技术弹药库（被追问时展开）

### UDP 5644 环回 JSON 控制面（架构核心，必问）
- edge.exe 是**外置子进程**（不是进程内库），UI 与引擎之间用 **127.0.0.1:5644 UDP** 传 JSON 消息。
- 帧格式三字段：`msgtype / tag / cmd`；**tag 0–999 循环复用**做请求关联（类似 id），防止长跑溢出。
- 坑：Windows 的 UDP 环回在对方端口关掉后会发 ICMP Port Unreachable，让后续 `recv` 抛异常——设 **SIO_UDP_CONNRESET** 把这个行为关掉。
- 为什么选 UDP 环回：协议是旧客户端时代定下的，引擎侧不动，新客户端照旧兼容。

### TAP 网卡安装链（驱动层，第二必问）
- 链路：安装包带 tapinstall → 安装后 **20 秒上限 / 500ms 间隔轮询**设备就绪 → netsh 把默认名改成 `n2n` → 失败时走 **rename_tap.vbs 回退**（提权脚本兜底）。
- 引擎通过这张虚拟网卡收发虚拟网流量，驱动在就不在直接决定能不能连。

### AnyScp 终端桥（跨技术栈亮点）
- SSH 用 **SSH.NET** 的 shell stream；会话挂 **tmux attach**（断线会话不丢）。
- 终端 UI 是 WebView2 里跑 **xterm.js**：WinUI3 用 `SetVirtualHostNameToFolderMapping` 把本地目录映射成虚拟域 `anyscp.local`，前端资产从这读；SSH 数据 **base64 后 PostWebMessage** 喂给 xterm；右键菜单用 **Win32 TrackPopupMenu** 解 airspace（WinUI3 弹层层级限制）。
- 一句话：C# 管连接和生命周期，JS 管终端渲染，base64 PostWebMessage 是两者的桥。

### 自研响应式引擎（前端出身的故事线）
- 文件：`src/Reactive/` 8 个文件（Effect/Ref/Computed/Scheduler/Watch/ReactiveBase/ReactiveHooks/ReactiveObject）。
- 三个关键设计：**ThreadStatic Ambient** 存当前收集上下文（依赖收集像 Vue 一样在 getter 时发生）；**值相等短路**（set 前比对，相等不通知）；**DispatcherQueue 批量 flush**（同一帧多次写只渲染一次，等价 nextTick 合并）。
- 为什么不用现成 MVVM：Microsoft.UI.Reactor 是预览版（0.1.0-preview.13），钩子只有 UseState/UseEffect 量级；我需要的是完整 Vue 语义，自研 8 文件可控且我有心智模型。

### 稳定性三件套
- 崩溃自愈：`RegisterApplicationRestart`，失败 60 秒内不无限重启（门槛）；另有 WatchdogService、DailyRelaunchService（每日定时重启防内存慢性泄漏）、PowerEventService（睡眠唤醒后重连）。
- 无边框窗口：`WM_NCCALCSIZE` 干掉系统白边 7.5px；拖动用 **16ms 轮询**跟手。

### 打包约束（踩坑点）
- `WindowsPackageType=None`：非 MSIX 商店分发，散装 exe + NSIS；
- **R2R（ReadyToRun）关闭**：开着会撞崩溃 **0xC000027B**（WinUI3 已知问题）；
- x64 + arm64 双架构，TAP 驱动按架构带 tap-win64 / tap-arm64。

## 2.6 必背数字锚点

| 数字 | 含义 |
|---|---|
| **UDP 5644** | 引擎控制面端口 |
| **tag 0–999** | 请求关联 id 循环范围 |
| **20s / 500ms** | TAP 安装轮询上限/间隔 |
| **7.5px / 16ms** | 白边消除 / 拖动轮询 |
| **60s** | 崩溃自愈重启门槛 |
| **41 xUnit** | 响应式引擎单测数 |
| **13 组件 / 19 Store** | V 系列 / Pinia 式状态 |
| **12 / 11 / 14** | DnetList 页 / AnyScp 页 / 设置页 |
| **15 测试域** | testcase 文档数（00 总览 + 14 域） |
| **R0–R71** | 开发轮次范围 |
| **x64 + arm64** | 发布双架构 |
| **0xC000027B** | R2R 开启会撞的崩溃码 |
| **v1.4.5** | 被测版本号（version.txt） |

## 2.7 高频追问应答

**Q：C# 你是专注写的吗？（必问，接住 AI 结对口径）**
A：诚实说，是 AI 结对交付——我不逐行手写 C#，但**架构决策、协议设计、验收门禁是我的**：响应式引擎的语义设计（怎么映射 Vue3）、UDP 控制面的消息契约、像素级对齐的验收标准都是我定的。我的价值是把前端架构思维（响应式、状态管理、组件化）移植到一个没有这套东西的技术栈里。

**Q：为什么 UDP 不换 stdio 管道或 gRPC？**
A：控制协议是旧客户端定的，引擎（edge.exe）不改，新客户端兼容旧协议才能保证用户引擎资产无缝升级。环回 UDP 本身够轻，坑（SIO_UDP_CONNRESET）我知道怎么处理。

**Q：UI 怎么做到像素级对齐？**
A：旧客户端并排开着对照，验收按 testcase 文档逐域断言；缩放 100% 是断言基准，125%/150% 另跑冒烟；深浅主题各一轮 P0。

**Q：响应式引擎最难的部分？**
A：调度器。要做到「同一帧内多次写状态只渲染一次」，就得在 DispatcherQueue 上做批量 flush，加上 ThreadStatic 的依赖收集上下文管理——收集和调度两套状态机要对得上，41 个单测主要卡这块。

**Q：xterm 终端为什么要套 WebView2？**
A：终端渲染生态在 JS 这边（xterm.js + tmux 体验），C# 侧没有成熟等价物；WebView2 映射本地目录成虚拟域加载资产，PostWebMessage 传数据，两边各用最强的。

**Q：安装包要注意什么？**
A：散装分发（WindowsPackageType=None）+ NSIS；R2R 必须关（0xC000027B）；TAP 驱动按架构分 tap-win64/tap-arm64；引擎文件完整性在 Splash 自检里验。

## 2.8 分工清单：哪些 AI 做的，哪些我做的（防穿帮核心）

**总模式一句话**：「C# 我不逐行手写——**架构语义、协议契约、验收标准是我出的，代码是 AI 结对实现的，行为是我逐域验收的**。」

| 工作 | 谁做的 | 面试怎么说 |
|---|---|---|
| **架构决策**：把 Vue3 响应式移植进 C# | **我** | 「项目最核心的决策，来自我的前端心智模型——React/GSAP 式钩子不够用，我要完整 Vue 语义」 |
| Ref/Computed/Effect/**Scheduler 的语义设计**（映射表） | **我** | 「语义是我定义的：依赖收集在 getter、值相等短路、DispatcherQueue 批量 flush——AI 按语义表实现」 |
| UDP 5644 控制面**消息契约**（msgtype/tag/cmd 帧） | **我** | 「契约对着旧客户端协议定的，引擎不动，我做宿主」 |
| **轮次规划**（TODO R0–R71 里程碑拆解） | **我** | 「节奏和每轮目标是我排的，每轮交付可运行文件」 |
| **testcase 15 域验收文档**（含账号矩阵 ACC-A~D） | **我** | 「验收标准是我写的——这是负责人身份的直接证据」 |
| **像素级对齐的逐域人工验收** | **我** | 「每个里程碑我按域逐条过，深浅主题、三种缩放各跑」 |
| Reactive 引擎 8 文件的 **C# 代码** | AI 结对 | 「代码 AI 写，41 个 xUnit 单测卡行为，绿了才算数」 |
| Edge 服务层 / TAP 安装链 / SSH 桥的**代码** | AI 结对 | 「AI 实现，我定验收口径（20s/500ms 轮询、SIO_UDP_CONNRESET 这些行为断言是我出的）」 |
| 41 个 xUnit **测试代码** | AI 结对 | 「测试代码 AI 写，**覆盖面我审**——调度器批量 flush 是重点卡位」 |
| NSIS 安装脚本 / UpdateBridge.c | AI 结对 | 「AI 写，双架构出包我验」 |
| edge.exe / nping / TAP 驱动 | **都不是** | 「外置既有资产，我做的是宿主：进程管理、控制面、驱动安装、UI」 |

**被追问「这段 C# 为什么这么写」时的答法**：答**语义和契约**（「我要求的语义是 XXX，调度行为是 XXX」），不装记得实现细节——「逐行实现是 AI 的，语义是我的，所以行为不符合预期时我知道改哪里」。

## 2.9 风险红线（防穿帮，必读）

1. **AI 结对口径必须主动说**（面试问答.md 已定）：「WinUI3 是 AI 结对独立交付，本质是把 Vue3 响应式架构思维移植到桌面端」。被动被拆穿是大伤，主动说反而是加分项。
2. **别说「精通 C#」**：说「能架构、能审、能调，最深的积累还是前端；C# 这项目证明的是跨栈交付能力」。
3. **时间线别编日期**：用「轮次」（R0–R71）叙述节奏，被问时长就说「和 SD-WAN、ERP 并行推进，轮次制交付」。
4. **别把 edge 引擎说成自己写的**：edge.exe 是外置 n2n 引擎，我做的是**宿主**——进程管理、控制面、驱动安装、UI。nping 也是外置 TUI 工具。
5. **测试账号密码**（fage66）别在面试里主动提，被问测试数据时说「有固定账号矩阵 ACC-A 到 D」即可。
6. **41 个单测的范围**：只覆盖响应式引擎（Reactive.Tests），别说成「全项目 41 个测试」；UI 验收走的是 testcase 文档人工域。
7. **Reactor 版本细节**（0.1.0-preview.13）被问「为什么自研」时才抛——「预览版钩子不够用」是充分理由。

---

# 第三章 上下游关系与协作口径（「你和谁对接？」必答）

两个项目都是**独立负责型**，协作面窄但清晰——正好和简历「独立负责多条产品线」的定位互为印证。被问「你和谁协作」时，答的不是人名，是**对接界面**。

## 3.1 WinUI3（Vlan-new）上下游

| 方向 | 对接方 | 对接内容 | 面试说法 |
|---|---|---|---|
| 上游·需求 | 公司产品决策 | 「用 WinUI3 替代 Tauri2 旧客户端」 | 「替代决策是公司定的，我负责落地」 |
| 上游·行为基准 | 旧客户端 vlan-old | 像素级对齐，testcase 15 域断言 | 「旧版就是我的需求文档，逐域对照验收」 |
| 平级·服务端 | api.vlan.cn 后端同事 | 走 swagger 契约（登录/组网/计费接口） | 「接口按 swagger 契约对齐，契约先行入库」 |
| 平级·引擎 | n2n edge 引擎（既有资产） | UDP 5644 协议固定，无「人」可谈 | 「引擎是既有资产，协议不变，我做宿主适配」 |
| 下游·验收 | 公司测试/自测 | 我写 testcase 文档，按账号矩阵（ACC-A~D）跑 | 「验收脚本我自己出，测试同事或我自己执行」 |
| 下游·交付 | 用户 | NSIS 双架构包、自更新通道 | 「装机包 + 自更新，崩溃自愈兜底」 |

## 3.2 vcode 上下游

| 方向 | 对接方 | 对接内容 | 面试说法 |
|---|---|---|---|
| 上游·资产 | Claude Code 发布产物（Anthropic） | 不是人，是逆向对象 | 「上游是官方发布产物，source maps 还原，没有对接人」 |
| 上游·模型 | DashScope（阿里云） | OpenAI 兼容接口，纯 API 无协作 | 「模型侧对接阿里云的兼容端点，标准协议」 |
| 平级·网关 | llm.vlan.cn 网关侧 | 流式转发、计费、models/self 模型清单 | 「网关的转发和计费由服务端维护，CLI 侧协议翻译是我的，两边以接口为契约」 |
| 平级·后端 | 公司 fobj 后端体系 | 用户中心 /ai-fobj/api/ 接口 | 「用户中心后端走公司 fobj 体系，契约先行」 |
| 自己·基建 | my-server（8788） | 遥测/MCP 注册表/OAuth blob | 「缺的端点我自己补，Node 轻量胶水服务」 |
| 下游·交付 | 内部用户 + VIP 客户 | code.vlan.cn 分发、用户中心充值 | 「发布流水线我维护，10.0.8.204 一条命令出六平台」 |
| 反馈回路 | 用户反馈 | my-server 反馈端点、BUG 记录 | 「反馈进 my-server，我来修」 |

## 3.3 可背话术（被问「你和谁对接」时直接说）

> 「这两个项目我是**独立负责**的，协作面主要是三类人：
> 一是**产品决策层**，需求以里程碑和轮次对齐——WinUI3 是 TODO 轮次制，每轮交付可运行文件；
> 二是**服务端同事**，对接方式是契约先行——WinUI3 按 swagger、用户中心按 /ai-fobj/api/ 契约文档，接口先入库再开发；
> 三是**网关侧**，vcode 的计费和流式转发在 llm.vlan.cn 网关，我做 CLI 到网关的协议翻译层。
> 引擎和模型都是标准协议的既有资产，不存在人对人的依赖。所以我的协作模式是『**契约对齐、独立交付**』——这也是为什么我能同时推三条产品线。」

## 3.4 本章红线

1. **别说团队庞大**：口径必须是「小协作面 + 独立交付」，说出一堆协作方反而和「独立负责」的简历定位冲突。
2. **网关归属留余地**：llm.vlan.cn 网关被深问时说「转发规则和计费由服务端侧维护，我负责 CLI 侧对接协议」——别认领网关内部实现，也别咬死「完全不是我做的」，说「边界在协议层」最安全。
3. **DashScope 不是对接人**：纯 API 调用，绝不说「我和阿里的人对接」。
4. **testcase 是你写的**：别说「测试团队给我的用例」，这 15 个域文档就是验收能力的证据。
5. **没有具体人名**：面试别编同事姓名/部门架构，「服务端同事」「网关侧」这种角色称呼就够，编细节必穿帮。
