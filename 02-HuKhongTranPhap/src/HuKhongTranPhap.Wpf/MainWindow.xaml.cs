using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Media.Media3D;
using System.Windows.Shapes;
using System.Windows.Threading;
using HuKhongTranPhap.Core.Engine;
using HuKhongTranPhap.Core.Models;
using HuKhongTranPhap.Wpf.Rendering;

namespace HuKhongTranPhap.Wpf;

public partial class MainWindow : Window
{
    private readonly FormationGraphEngine _engine = new();
    private readonly DispatcherTimer _waveTimer;
    private readonly DispatcherTimer _spin3DTimer;
    private readonly Random _rng = new();
    private readonly AxisAngleRotation3D _nodeSpin = new(new Vector3D(0, 1, 0), 0);
    private readonly AxisAngleRotation3D _bossSpin = new(new Vector3D(0, 1, 0), 0);

    private GeometryModel3D? _activeCoreModel;
    private GeometryModel3D? _bossModel;
    private string? _selectedNodeId;
    private FormationTickResult? _lastTick;

    public MainWindow()
    {
        InitializeComponent();

        _waveTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(750) };
        _waveTimer.Tick += (_, _) => ExecuteTick();

        _spin3DTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(33) };
        _spin3DTimer.Tick += (_, _) =>
        {
            _nodeSpin.Angle = (_nodeSpin.Angle + 1.8) % 360;
            _bossSpin.Angle = (_bossSpin.Angle - 1.1) % 360;
        };
        _spin3DTimer.Start();

        Init3DArena();
        RenderScene();
    }

    private void Init3DArena()
    {
        string modelsDir = System.IO.Path.Combine(AppContext.BaseDirectory, "Assets", "Models");
        if (!Directory.Exists(modelsDir)) return;

        var objFiles = Directory.GetFiles(modelsDir, "*.obj")
            .Select(System.IO.Path.GetFileName)
            .OrderBy(n => n)
            .ToList();

        // Boss 3D model (totem.obj) on the right side
        string bossPath = System.IO.Path.Combine(modelsDir, "totem.obj");
        if (File.Exists(bossPath))
        {
            var bossMesh = ObjMeshLoader.LoadNormalized(bossPath, 1.05);
            var bossMat = new DiffuseMaterial(new SolidColorBrush(Color.FromRgb(255, 77, 109)));
            _bossModel = new GeometryModel3D(bossMesh, bossMat) { BackMaterial = bossMat };
            var tg = new Transform3DGroup();
            tg.Children.Add(new RotateTransform3D(_bossSpin));
            tg.Children.Add(new TranslateTransform3D(1.35, -0.1, 0));
            _bossModel.Transform = tg;
            Scene3DGroup.Children.Add(_bossModel);
        }

        // Player Formation Core 3D model on the left side
        string defaultCore = File.Exists(System.IO.Path.Combine(modelsDir, "helix2.obj")) ? "helix2.obj" : objFiles.FirstOrDefault() ?? "";
        if (!string.IsNullOrEmpty(defaultCore))
        {
            SetPlayer3DModel(System.IO.Path.Combine(modelsDir, defaultCore));
        }

        ModelSelectorCombo.ItemsSource = objFiles;
        ModelSelectorCombo.SelectedItem = defaultCore;
    }

    private void SetPlayer3DModel(string objPath)
    {
        if (!File.Exists(objPath)) return;
        if (_activeCoreModel is not null)
        {
            Scene3DGroup.Children.Remove(_activeCoreModel);
        }

        var mesh = ObjMeshLoader.LoadNormalized(objPath, 1.0);
        var mat = new DiffuseMaterial(new SolidColorBrush(Color.FromRgb(0, 245, 212)));
        _activeCoreModel = new GeometryModel3D(mesh, mat) { BackMaterial = mat };
        var tg = new Transform3DGroup();
        tg.Children.Add(new RotateTransform3D(_nodeSpin));
        tg.Children.Add(new TranslateTransform3D(-1.35, -0.1, 0));
        _activeCoreModel.Transform = tg;
        Scene3DGroup.Children.Add(_activeCoreModel);
    }

    private void ModelSelectorCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ModelSelectorCombo.SelectedItem is string fileName)
        {
            string path = System.IO.Path.Combine(AppContext.BaseDirectory, "Assets", "Models", fileName);
            SetPlayer3DModel(path);
        }
    }

    private void StartWaveBtn_Click(object sender, RoutedEventArgs e)
    {
        _engine.StartWave();
        _waveTimer.Start();
        StatusText.Text = $"Đợt {_engine.WaveNumber} bắt đầu! Dòng linh lực đang vận hành...";
        RenderScene();
    }

    private void StepOnceBtn_Click(object sender, RoutedEventArgs e)
    {
        _lastTick = _engine.StepSimulationTick();
        StatusText.Text = _lastTick.Summary;
        RenderScene();
    }

    private void ResetBtn_Click(object sender, RoutedEventArgs e)
    {
        _waveTimer.Stop();
        _selectedNodeId = null;
        _lastTick = null;
        _engine.SeedStarterCircuit();
        StatusText.Text = "Đã khôi phục trận pháp khởi đầu.";
        RenderScene();
    }

    private void BuyNode_Click(object sender, RoutedEventArgs e)
    {
        if (sender is not Button { Tag: string tag } || !Enum.TryParse<FormationNodeType>(tag, out var nodeType))
        {
            return;
        }

        double x = 70 + (_engine.Nodes.Count % 4) * 140 + _rng.Next(-12, 13);
        double y = 70 + ((_engine.Nodes.Count / 4) % 3) * 110 + _rng.Next(-12, 13);
        var (_, node, msg) = _engine.BuyAndPlaceNode(nodeType, x, y);
        if (node is not null)
        {
            _selectedNodeId = node.Id;
        }
        StatusText.Text = msg;
        RenderScene();
    }

    private void UpgradeSelectedBtn_Click(object sender, RoutedEventArgs e)
    {
        if (_selectedNodeId is null)
        {
            StatusText.Text = "Hãy bấm chọn một Node trên mạch trước.";
            return;
        }

        var (_, msg) = _engine.UpgradeNode(_selectedNodeId);
        StatusText.Text = msg;
        RenderScene();
    }

    private void ExecuteTick()
    {
        _lastTick = _engine.StepSimulationTick();
        StatusText.Text = _lastTick.Summary;
        if (!_engine.IsWaveActive)
        {
            _waveTimer.Stop();
        }
        RenderScene();
    }

    private void RenderScene()
    {
        WaveText.Text = $"Đợt {_engine.WaveNumber} • Linh Tinh: {_engine.SpiritGold}";
        BarrierLabel.Text = $"Kết Giới: {_engine.BarrierHp:F0} / {_engine.MaxBarrierHp:F0}";
        BarrierBar.Maximum = _engine.MaxBarrierHp;
        BarrierBar.Value = _engine.BarrierHp;

        EnemyLabel.Text = $"{_engine.CurrentEnemy.Name}: {_engine.CurrentEnemy.CurrentHp:F0} / {_engine.CurrentEnemy.MaxHp:F0}";
        EnemyBar.Maximum = _engine.CurrentEnemy.MaxHp;
        EnemyBar.Value = _engine.CurrentEnemy.CurrentHp;

        CircuitCanvas.Children.Clear();

        for (int gx = 0; gx < 800; gx += 40)
        {
            CircuitCanvas.Children.Add(new Line
            {
                X1 = gx, Y1 = 0, X2 = gx, Y2 = 620,
                Stroke = new SolidColorBrush(Color.FromRgb(16, 26, 44)),
                StrokeThickness = 1
            });
        }

        foreach (var edge in _engine.Edges)
        {
            var from = _engine.Nodes.FirstOrDefault(n => n.Id == edge.FromNodeId);
            var to = _engine.Nodes.FirstOrDefault(n => n.Id == edge.ToNodeId);
            if (from is null || to is null) continue;

            var pulse = _lastTick?.Pulses.FirstOrDefault(p => p.EdgeId == edge.Id);
            var line = new Line
            {
                X1 = from.X + 48, Y1 = from.Y + 26,
                X2 = to.X + 48, Y2 = to.Y + 26,
                Stroke = pulse is not null
                    ? new SolidColorBrush(Color.FromRgb(0, 245, 212))
                    : new SolidColorBrush(Color.FromRgb(45, 78, 118)),
                StrokeThickness = pulse is not null ? 3.2 : 2.0
            };
            CircuitCanvas.Children.Add(line);

            if (pulse is not null)
            {
                var badge = new TextBlock
                {
                    Text = $"{pulse.EnergyValue:F0}",
                    Foreground = Brushes.Gold,
                    FontSize = 11,
                    FontWeight = FontWeights.Bold
                };
                Canvas.SetLeft(badge, (from.X + to.X) / 2 + 40);
                Canvas.SetTop(badge, (from.Y + to.Y) / 2 + 10);
                CircuitCanvas.Children.Add(badge);
            }
        }

        foreach (var node in _engine.Nodes)
        {
            var accent = (Color)ColorConverter.ConvertFromString(node.AccentHex);
            bool isSelected = node.Id == _selectedNodeId;

            var card = new Border
            {
                Width = 104,
                Height = 54,
                CornerRadius = new CornerRadius(8),
                Background = new SolidColorBrush(Color.FromRgb(18, 29, 49)),
                BorderBrush = new SolidColorBrush(isSelected ? Colors.White : accent),
                BorderThickness = new Thickness(isSelected ? 2.5 : 1.5),
                Cursor = System.Windows.Input.Cursors.Hand,
                Tag = node.Id
            };

            var row = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center, HorizontalAlignment = HorizontalAlignment.Center };
            string? iconFile = node.Type switch
            {
                FormationNodeType.SpiritSource => "tile-gem.png",
                FormationNodeType.Amplifier => "sparkle.png",
                FormationNodeType.Splitter => "lightning.png",
                FormationNodeType.FireballEmitter => "fire.png",
                _ => null
            };
            if (iconFile is not null)
            {
                row.Children.Add(new Image
                {
                    Source = new BitmapImage(new Uri($"pack://application:,,,/Assets/Images/{iconFile}")),
                    Width = 18,
                    Height = 18,
                    Margin = new Thickness(0, 0, 4, 0)
                });
            }

            var stack = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            stack.Children.Add(new TextBlock
            {
                Text = node.Name,
                Foreground = new SolidColorBrush(accent),
                FontSize = 10.5,
                FontWeight = FontWeights.Bold,
                MaxWidth = 74,
                TextTrimming = TextTrimming.CharacterEllipsis
            });
            stack.Children.Add(new TextBlock
            {
                Text = $"Lv.{node.Level}",
                Foreground = Brushes.LightGray,
                FontSize = 10
            });
            row.Children.Add(stack);
            card.Child = row;

            card.MouseLeftButtonDown += (_, _) => OnNodeClicked(node.Id);
            Canvas.SetLeft(card, node.X);
            Canvas.SetTop(card, node.Y);
            CircuitCanvas.Children.Add(card);
        }

        if (_lastTick is not null)
        {
            foreach (var shot in _lastTick.Projectiles)
            {
                var burst = new TextBlock
                {
                    Text = shot.Healing > 0 ? $"-{shot.Damage:F0} / +{shot.Healing:F0}HP" : $"-{shot.Damage:F0} DMG",
                    Foreground = (SolidColorBrush)new BrushConverter().ConvertFromString(shot.ColorHex)!,
                    FontWeight = FontWeights.Bold,
                    FontSize = 12
                };
                Canvas.SetLeft(burst, shot.SourceX + 10);
                Canvas.SetTop(burst, shot.SourceY - 18);
                CircuitCanvas.Children.Add(burst);
            }
        }
    }

    private void OnNodeClicked(string clickedId)
    {
        if (_selectedNodeId is null)
        {
            _selectedNodeId = clickedId;
            StatusText.Text = $"Đã chọn {clickedId}. Bấm vào Node khác để nối mạch, hoặc bấm [Nâng Cấp].";
        }
        else if (_selectedNodeId == clickedId)
        {
            _selectedNodeId = null;
            StatusText.Text = "Đã bỏ chọn Node.";
        }
        else
        {
            var (_, msg) = _engine.TryConnect(_selectedNodeId, clickedId);
            StatusText.Text = msg;
            _selectedNodeId = null;
        }
        RenderScene();
    }
}
