[CmdletBinding()]
param([string]$SourceRoot = $PSScriptRoot)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $SourceRoot).Path
$local = [Environment]::GetFolderPath('LocalApplicationData')
$programs = [Environment]::GetFolderPath('Programs')
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
$installRoot = Join-Path $local 'Programs\Calendar Studio'
$entryPoint = Join-Path $installRoot 'index.html'
$icon = Join-Path $installRoot 'assets\brand\calendar-studio.ico'
$page = [Uri]::new($entryPoint).AbsoluteUri
$startShortcut = Join-Path $programs 'Calendar Studio.lnk'
$desktopShortcut = Join-Path $desktop 'Calendar Studio.lnk'
$workRoot = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Documents\Calendar Files'

$browser = @(
    (Join-Path $local 'Google\Chrome\Application\chrome.exe')
    (Join-Path ([Environment]::GetFolderPath('ProgramFiles')) 'Google\Chrome\Application\chrome.exe')
    (Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Google\Chrome\Application\chrome.exe')
    (Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft\Edge\Application\msedge.exe')
    (Join-Path ([Environment]::GetFolderPath('ProgramFiles')) 'Microsoft\Edge\Application\msedge.exe')
) | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
if (-not $browser) { throw 'Calendar Studio needs an installed copy of Chrome or Edge.' }

$fixed = @('styles.css', 'vendor\htmx\htmx.min.js', 'vendor\htmx\LICENSE',
    'assets\brand\calendar-studio.png', 'assets\brand\calendar-studio.ico')
$patterns = [ordered]@{ src = '*.js'; assets = '*.png'; examples = '*.calendar' }
$payload = @($fixed)
foreach ($folder in $patterns.Keys) {
    $files = @(Get-ChildItem -LiteralPath (Join-Path $source $folder) -File -Filter $patterns[$folder])
    if (-not $files.Count) { throw "The app bundle is missing files in $folder." }
    $payload += $files | ForEach-Object { Join-Path $folder $_.Name }
}
$payload += 'index.html'
foreach ($relative in $payload) {
    if (-not (Test-Path -LiteralPath (Join-Path $source $relative) -PathType Leaf)) {
        throw "The app bundle is missing $relative. Extract the full project before installing."
    }
}

function Complete-File([string]$Temporary, [string]$Destination) {
    if (Test-Path -LiteralPath $Destination) {
        [IO.File]::Replace($Temporary, $Destination, [NullString]::Value)
    } else {
        [IO.File]::Move($Temporary, $Destination)
    }
}

function Ensure-AppDirectory([string]$Path) {
    if (Test-Path -LiteralPath $Path) {
        $item = Get-Item -LiteralPath $Path -Force
        if (-not $item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw "The app cannot write into this installation path: $Path"
        }
    } else {
        [IO.Directory]::CreateDirectory($Path) | Out-Null
    }
}

$lock = [Threading.Mutex]::new($false, 'Local\CalendarStudio.Install')
$locked = $false
try {
    try { $locked = $lock.WaitOne(15000) } catch [Threading.AbandonedMutexException] { $locked = $true }
    if (-not $locked) { throw 'A Calendar Studio installation is already running.' }

    $shell = New-Object -ComObject WScript.Shell
    $links = @($startShortcut, $desktopShortcut)
    foreach ($linkPath in $links) {
        if (Test-Path -LiteralPath $linkPath) {
            $existing = $shell.CreateShortcut($linkPath)
            if ($existing.Arguments -ne "--app=$page") { throw "An unrelated shortcut already uses $linkPath." }
        }
    }

    Ensure-AppDirectory (Join-Path $local 'Programs')
    Ensure-AppDirectory $installRoot
    $marker = Join-Path $installRoot '.calendar-studio-install'
    if (Test-Path -LiteralPath $marker -PathType Leaf) {
        if ([IO.File]::ReadAllText($marker) -ne 'Calendar Studio') { throw "Unknown installation marker in $installRoot." }
    } elseif (Get-ChildItem -LiteralPath $installRoot -Force | Select-Object -First 1) {
        throw "Another installation already uses $installRoot."
    } else {
        [IO.File]::WriteAllText($marker, 'Calendar Studio')
    }

    Ensure-AppDirectory (Split-Path -Parent $workRoot)
    Ensure-AppDirectory $workRoot
    if (Test-Path -LiteralPath (Join-Path $workRoot 'index.html')) { throw "A web app already uses $workRoot." }
    Ensure-AppDirectory (Join-Path $workRoot 'Photos')
    $folderMarker = Join-Path $workRoot '.calendar-studio-folder'
    if (Test-Path -LiteralPath $folderMarker) {
        $folderId = [IO.File]::ReadAllText($folderMarker).Trim()
        $parsedId = [Guid]::Empty
        if (-not [Guid]::TryParse($folderId, [ref]$parsedId)) { throw "Invalid calendar folder marker in $workRoot." }
    } else {
        $folderId = [Guid]::NewGuid().ToString()
        [IO.File]::WriteAllText($folderMarker, $folderId)
    }
    $configuration = @{ id = $folderId; path = $workRoot } | ConvertTo-Json -Compress
    foreach ($example in (Get-ChildItem -LiteralPath (Join-Path $source 'examples') -File -Filter '*.calendar')) {
        $savedExample = Join-Path $workRoot $example.Name
        if (-not (Test-Path -LiteralPath $savedExample)) {
            [IO.File]::Copy($example.FullName, $savedExample)
        }
    }

    foreach ($relative in $payload) {
        $parent = $installRoot
        $relativeParent = Split-Path -Parent $relative
        if ($relativeParent) {
            foreach ($segment in ($relativeParent -split '[\\/]')) {
                $parent = Join-Path $parent $segment
                Ensure-AppDirectory $parent
            }
        }
        $target = Join-Path $installRoot $relative
        $temporary = "$target.$([Guid]::NewGuid().ToString('N')).tmp"
        try {
            if ($relative -eq 'src\windows-workspace.js') {
                [IO.File]::WriteAllText($temporary, "globalThis.CalendarWindowsWorkspace = $configuration;")
            } else {
                [IO.File]::Copy((Join-Path $source $relative), $temporary)
            }
            Complete-File $temporary $target
        } finally {
            if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
        }
    }

    foreach ($linkPath in $links) {
        if (Test-Path -LiteralPath $linkPath) {
            $existing = $shell.CreateShortcut($linkPath)
            if ($existing.TargetPath -eq $browser -and $existing.IconLocation -eq "$icon,0" -and $existing.WorkingDirectory -eq $installRoot) {
                continue
            }
        }
        $temporary = Join-Path (Split-Path -Parent $linkPath) "$([Guid]::NewGuid().ToString('N')).lnk"
        try {
            $shortcut = $shell.CreateShortcut($temporary)
            $shortcut.TargetPath = $browser
            $shortcut.Arguments = "--app=$page"
            $shortcut.WorkingDirectory = $installRoot
            $shortcut.IconLocation = "$icon,0"
            $shortcut.Description = 'Open Calendar Studio'
            $shortcut.Save()
            Complete-File $temporary $linkPath
        } finally {
            if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
        }
    }

    [pscustomobject]@{
        App = $entryPoint
        Browser = $browser
        StartMenuShortcut = $startShortcut
        DesktopShortcut = $desktopShortcut
        CalendarFiles = $workRoot
    }
} finally {
    if ($locked) { $lock.ReleaseMutex() }
    $lock.Dispose()
}
