@echo off
rem vv —— Vv Transcribe 的 Windows 命令行入口（#378，对应 mac 那支 bin/vv）。
rem 这一层只做一件事：找到「装着这个脚本的那份 Electron」，用它的 node 模式跑 asar 里那个 CLI 产物。
rem 参数原样转过去；业务逻辑、错误话术、退出码全在 vv.mjs 里，这里不重写第二遍。
rem
rem 退出码只有一条是自己的：127 = 这个包里的运行时找不到。其余都从 vv.mjs 来（0/1/2/3/130）。
rem
rem 下面这两行提示刻意只写 ASCII：cmd.exe 的 echo 是按控制台输出码页（简体中文默认 CP936）落字的，
rem 而这份文件进仓库是 UTF-8，中文在这里会先变成乱码再变成工单。vv.mjs 自己的中文不受影响——
rem Node 对控制台句柄走 WriteConsoleW，写的是 UTF-16，跟 chcp 无关，所以这里也不去动 chcp。

setlocal EnableExtensions

rem %~dp0 = 这个脚本自己所在的目录（带尾反斜杠）。打包版落在 <安装根>\resources\bin\，往上两级才是根。
set "ROOT=%~dp0..\.."
for %%I in ("%ROOT%") do set "ROOT=%%~fI"

if exist "%ROOT%\Vv Transcribe.exe" goto packaged

rem 仓库里直接跑（dev 验收走这条）：用 devDependencies 那份 electron + 构建产物，那时 ROOT 就是仓库根
set "RUNNER=%ROOT%\node_modules\.bin\electron.cmd"
set "ENTRY=%ROOT%\dist-electron\cli\vv.mjs"
rem 这一支探的是产物本身在不在（罐子是 dev 布局，没有 asar）
set "PROBE=%ENTRY%"
goto run

:packaged
set "RUNNER=%ROOT%\Vv Transcribe.exe"
set "ENTRY=%ROOT%\resources\app.asar\dist-electron\cli\vv.mjs"
rem 文件系统看不见 asar 里面（if exist 走的是真 fs），所以这一支查的是「那罐 asar 在不在」，
rem 里面那个产物由构建保证（vite 的第三个 electron 入口），打包实测核过。
set "PROBE=%ROOT%\resources\app.asar"

:run
if exist "%RUNNER%" if exist "%PROBE%" goto launch
echo vv: runtime not found: %RUNNER% 1>&2
echo vv: or the app bundle at %PROBE%
echo vv: in the repo run "pnpm build" first; do not copy vv.cmd out of the installed app - it finds Electron by its own location
exit /b 127

:launch
rem ELECTRON_RUN_AS_NODE 是关键那一步：少了它，这个 exe 会当成 GUI 应用起来（#374 在 mac 上实测过同一件事）
set "ELECTRON_RUN_AS_NODE=1"
call "%RUNNER%" "%ENTRY%" %*
exit /b %ERRORLEVEL%
