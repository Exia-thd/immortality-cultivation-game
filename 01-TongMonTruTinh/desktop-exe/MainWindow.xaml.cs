using System;
using System.IO;
using System.Windows;
using System.Windows.Input;
using Microsoft.Web.WebView2.Core;

namespace ThanhVanBiCanh3D;

public partial class MainWindow : Window
{
    private bool _isFullscreen;
    private WindowStyle _savedStyle;
    private ResizeMode _savedResizeMode;
    private WindowState _savedState;

    public MainWindow()
    {
        InitializeComponent();
        Loaded += MainWindow_Loaded;
        Activated += MainWindow_Activated;
    }

    private void MainWindow_Activated(object? sender, EventArgs e)
    {
        // Native-game feel: when returning via Alt+Tab or from a second monitor,
        // immediately hand keyboard & WebView2 focus back to the 3D canvas!
        if (GameWebView.CoreWebView2 is null) return;
        Dispatcher.BeginInvoke(new Action(() =>
        {
            if (IsActive && GameWebView.IsLoaded)
            {
                GameWebView.Focus();
            }
        }));
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        try
        {
            var distDir = ResolveDistDirectory();
            if (distDir is null)
            {
                LoadingBanner.Text = "Không tìm thấy thư mục dist/index.html! Hãy chạy build-windows-exe.ps1 trước.";
                return;
            }

            var userDataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "ThanhVanBiCanh3D",
                "WebView2Data"
            );
            Directory.CreateDirectory(userDataDir);

            // Prefer discrete GPU (e.g. NVIDIA GTX on Optimus laptops) & avoid --enable-zero-copy D3D11 stalls!
            var envOptions = new CoreWebView2EnvironmentOptions(
                "--force_high_performance_gpu --enable-gpu-rasterization --ignore-gpu-blocklist --use-angle=d3d11 --autoplay-policy=no-user-gesture-required"
            );

            var env = await CoreWebView2Environment.CreateAsync(null, userDataDir, envOptions);
            await GameWebView.EnsureCoreWebView2Async(env);

            var core = GameWebView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = true;

            // Auto-approve Pointer Lock & fullscreen permissions so 360° camera feels 100% native!
            core.PermissionRequested += (_, args) =>
            {
                args.State = CoreWebView2PermissionState.Allow;
            };

            core.NavigationCompleted += (_, _) =>
            {
                LoadingBanner.Visibility = Visibility.Collapsed;
                GameWebView.Focus();
            };

            // Mount built game dist/ directly from local disk (zero HTTP server / Vite overhead!)
            core.SetVirtualHostNameToFolderMapping(
                "thanhvan.local",
                distDir,
                CoreWebView2HostResourceAccessKind.Allow
            );

            core.Navigate("https://thanhvan.local/index.html");
        }
        catch (Exception ex)
        {
            LoadingBanner.Text = $"Lỗi khởi động WebView2: {ex.Message}";
            MessageBox.Show(
                $"Không thể khởi động Thanh Vân Bí Cảnh 3D:\n{ex.Message}",
                "Thanh Vân Bí Cảnh 3D",
                MessageBoxButton.OK,
                MessageBoxImage.Error
            );
        }
    }

    private static string? ResolveDistDirectory()
    {
        var baseDir = AppContext.BaseDirectory;
        var candidates = new[]
        {
            Path.Combine(baseDir, "dist"),
            Path.GetFullPath(Path.Combine(baseDir, "..", "web-3d-rpg", "dist")),
            Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "web-3d-rpg", "dist")),
        };

        foreach (var dir in candidates)
        {
            if (File.Exists(Path.Combine(dir, "index.html")))
            {
                return dir;
            }
        }
        return null;
    }

    private void Window_PreviewKeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.F11 || (e.Key == Key.System && e.SystemKey == Key.Enter))
        {
            ToggleFullscreen();
            e.Handled = true;
        }
    }

    private void ToggleFullscreen()
    {
        if (!_isFullscreen)
        {
            _savedStyle = WindowStyle;
            _savedResizeMode = ResizeMode;
            _savedState = WindowState;

            WindowStyle = WindowStyle.None;
            ResizeMode = ResizeMode.NoResize;
            WindowState = WindowState.Normal;
            WindowState = WindowState.Maximized;
            _isFullscreen = true;
        }
        else
        {
            WindowStyle = _savedStyle;
            ResizeMode = _savedResizeMode;
            WindowState = _savedState;
            _isFullscreen = false;
        }
    }
}
