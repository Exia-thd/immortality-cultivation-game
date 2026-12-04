using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shapes;
using EventGraph.Engine.Models;
using EventGraph.Engine.Runtime;

namespace EventGraph.Editor.Wpf;

public partial class MainWindow : Window
{
    private DialogueGraph _graph;
    private DialogueRunner _runner;
    private int _extraNodeCount = 1;

    public MainWindow()
    {
        InitializeComponent();
        _graph = DialogueRunner.CreateSampleQuestGraph();
        _runner = new DialogueRunner(_graph);
        LocaleCombo.ItemsSource = new[] { "vi", "en" };
        LocaleCombo.SelectedItem = "vi";
        _runner.Start();
        RefreshView();
    }

    public sealed record ChoiceViewItem(string Id, string Text);

    private void LocaleCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_runner is not null && LocaleCombo.SelectedItem is string loc)
        {
            _runner.Locale = loc;
            RefreshView();
        }
    }

    private void VipRepCheck_Changed(object sender, RoutedEventArgs e)
    {
        _runner.State.Numbers["reputation"] = VipRepCheck.IsChecked == true ? 15 : 0;
        RefreshView();
    }

    private void NextBtn_Click(object sender, RoutedEventArgs e)
    {
        _runner.Advance();
        RefreshView();
    }

    private void ChoiceBtn_Click(object sender, RoutedEventArgs e)
    {
        if (sender is Button { Tag: string choiceId })
        {
            _runner.SelectChoice(choiceId);
            RefreshView();
        }
    }

    private void RestartPlaytestBtn_Click(object sender, RoutedEventArgs e)
    {
        _runner = new DialogueRunner(_graph)
        {
            Locale = LocaleCombo.SelectedItem as string ?? "vi"
        };
        if (VipRepCheck.IsChecked == true)
        {
            _runner.State.Numbers["reputation"] = 15;
        }
        _runner.Start();
        StatusText.Text = "Đã khởi động lại Playtest.";
        RefreshView();
    }

    private void AddSpeechNodeBtn_Click(object sender, RoutedEventArgs e)
    {
        string newId = $"n-custom-{_extraNodeCount++}";
        _graph.Nodes.Add(new DialogueNode
        {
            Id = newId,
            Type = DialogueNodeType.Speech,
            SpeakerKey = "npc.elder",
            TextKey = "dlg.elder.accepted",
            X = 240 + (_extraNodeCount * 40) % 400,
            Y = 330,
            NextNodeId = "n-end"
        });
        StatusText.Text = $"Đã thêm Node [{newId}] vào đồ thị.";
        RefreshView();
    }

    private void ExportGraphBtn_Click(object sender, RoutedEventArgs e)
    {
        Clipboard.SetText(_runner.ExportGraphJson());
        StatusText.Text = "Đã sao chép Graph JSON (bao gồm Localization) vào Clipboard!";
    }

    private void SaveSnapshotBtn_Click(object sender, RoutedEventArgs e)
    {
        Clipboard.SetText(_runner.SaveSnapshotJson());
        StatusText.Text = "Đã sao chép Save/Load Snapshot JSON vào Clipboard!";
    }

    private void RefreshView()
    {
        SpeakerText.Text = _runner.GetSpeakerText();
        BodyText.Text = _runner.GetBodyText();

        var choices = _runner.GetAvailableChoices()
            .Select(c => new ChoiceViewItem(c.Id, c.Text))
            .ToList();
        ChoicesList.ItemsSource = choices;
        NextBtn.IsEnabled = choices.Count == 0 && !_runner.IsFinished;

        BlackboardBox.Text = _runner.SaveSnapshotJson();
        RenderGraphCanvas();
    }

    private void RenderGraphCanvas()
    {
        GraphCanvas.Children.Clear();

        foreach (var node in _graph.Nodes)
        {
            DrawEdge(node, node.NextNodeId, Colors.SlateGray);
            DrawEdge(node, node.TrueNodeId, Colors.MediumSeaGreen);
            DrawEdge(node, node.FalseNodeId, Colors.IndianRed);
            foreach (var c in node.Choices)
            {
                DrawEdge(node, c.TargetNodeId, Colors.CornflowerBlue);
            }
        }

        foreach (var node in _graph.Nodes)
        {
            bool isActive = _runner.CurrentNode?.Id == node.Id;
            Color accent = node.Type switch
            {
                DialogueNodeType.Start => Colors.MediumSpringGreen,
                DialogueNodeType.Choice => Colors.Gold,
                DialogueNodeType.EventAction => Colors.Violet,
                DialogueNodeType.ConditionBranch => Colors.DeepSkyBlue,
                DialogueNodeType.End => Colors.Salmon,
                _ => Colors.LightSkyBlue
            };

            var border = new Border
            {
                Width = 120,
                Height = 52,
                CornerRadius = new CornerRadius(7),
                Background = new SolidColorBrush(Color.FromRgb(27, 33, 48)),
                BorderBrush = new SolidColorBrush(isActive ? Colors.White : accent),
                BorderThickness = new Thickness(isActive ? 2.6 : 1.5)
            };

            var stack = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            stack.Children.Add(new TextBlock
            {
                Text = node.Id,
                Foreground = new SolidColorBrush(accent),
                FontSize = 11,
                FontWeight = FontWeights.Bold,
                HorizontalAlignment = HorizontalAlignment.Center
            });
            stack.Children.Add(new TextBlock
            {
                Text = node.Type.ToString(),
                Foreground = Brushes.LightGray,
                FontSize = 10,
                HorizontalAlignment = HorizontalAlignment.Center
            });
            border.Child = stack;

            Canvas.SetLeft(border, node.X);
            Canvas.SetTop(border, node.Y);
            GraphCanvas.Children.Add(border);
        }
    }

    private void DrawEdge(DialogueNode from, string? targetId, Color color)
    {
        if (string.IsNullOrWhiteSpace(targetId)) return;
        var to = _graph.Nodes.FirstOrDefault(n => n.Id == targetId);
        if (to is null) return;

        GraphCanvas.Children.Add(new Line
        {
            X1 = from.X + 60,
            Y1 = from.Y + 26,
            X2 = to.X + 60,
            Y2 = to.Y + 26,
            Stroke = new SolidColorBrush(color),
            StrokeThickness = 1.8
        });
    }
}
