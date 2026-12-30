# 使用 Windows 自带的 .NET Framework 编译器，生成无需安装游戏依赖的独立修改器。
param([switch]$Test)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$output = Join-Path $root '.private'
New-Item -ItemType Directory -Force -Path $output | Out-Null
$app = Join-Path $output 'PetArena-OwnerEditor.exe'
$common = @('/nologo', '/codepage:65001', '/optimize+', '/reference:System.Web.Extensions.dll',
    "/win32icon:$root\build\icon.ico", "$PSScriptRoot\SaveStore.cs", "$PSScriptRoot\Editor.cs",
    "$PSScriptRoot\PasswordForm.cs", "$PSScriptRoot\OwnerKey.cs", "$PSScriptRoot\GiftForm.cs")

# 测试入口与正式程序分开编译，正式 EXE 不提供重定向存档目录的命令行参数。
if ($Test) {
    $temp = Join-Path $root '.tmp\level-editor'
    New-Item -ItemType Directory -Force -Path $temp | Out-Null
    $runner = Join-Path $temp 'EditorTests.exe'
    # 使用加密样本验证双方签名格式，整个过程不访问实际存档。
    & node "$root\tests\editor-fixture.cjs" make
    if ($LASTEXITCODE -ne 0) { throw '样本生成失败。' }
    & $compiler "/resource:$temp\owner-test.json,owner.json" '/target:exe' '/main:EditorTests' "/out:$runner" @common "$root\tests\EditorTests.cs"
    if ($LASTEXITCODE -ne 0) { throw '测试程序编译失败。' }
    & $runner
    if ($LASTEXITCODE -ne 0) { throw '等级修改器测试失败。' }
    & node "$root\tests\editor-fixture.cjs" verify
    if ($LASTEXITCODE -ne 0) { throw '跨程序签名验证失败。' }
}

# 正式版只嵌入游戏验签公钥，不读取或打包任何私钥。
& $compiler "/resource:$root\electron\owner-public.json,owner.json" '/target:winexe' "/out:$app" @common
if ($LASTEXITCODE -ne 0) { throw '等级修改器编译失败。' }
Get-Item -LiteralPath $app | Select-Object FullName, Length
