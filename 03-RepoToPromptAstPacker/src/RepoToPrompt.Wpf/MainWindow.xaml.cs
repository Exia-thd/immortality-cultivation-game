using System.IO;
using System.Windows;
using System.Windows.Controls;
using RepoToPrompt.Core.Engine;
using RepoToPrompt.Core.Models;

namespace RepoToPrompt.Wpf;

public partial class MainWindow : Window
{
    private readonly RepoContextPacker _packer = new();
    private readonly string _presetFilePath = System.IO.Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "RepoToPromptAstPacker",
        "presets.json");

    private List<ProjectPreset> _presets = [];

    public MainWindow()
    {
        InitializeComponent();
        ModeCombo.ItemsSource = Enum.GetValues<PackingMode>();
        ModeCombo.SelectedItem = PackingMode.SignaturesOnly;
        LoadPresetsUi();
    }

    private void Window_DragOver(object sender, DragEventArgs e)
    {
        e.Effects = e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Copy : DragDropEffects.None;
        e.Handled = true;
    }

    private void Window_Drop(object sender, DragEventArgs e)
    {
        if (e.Data.GetData(DataFormats.FileDrop) is string[] paths && paths.Length > 0 && Directory.Exists(paths[0]))
        {
            RepoPathBox.Text = paths[0];
            RunPacking();
        }
    }

    private void BudgetSlider_ValueChanged(object sender, RoutedPropertyChangedEventArgs<double> e)
    {
        if (BudgetLabel is not null)
        {
            BudgetLabel.Text = $"Ngưỡng Token: {(int)e.NewValue} | Chế độ AST:";
        }
    }

    private void PackBtn_Click(object sender, RoutedEventArgs e) => RunPacking();

    private void CopyBtn_Click(object sender, RoutedEventArgs e)
    {
        if (!string.IsNullOrEmpty(OutputBox.Text))
        {
            Clipboard.SetText(OutputBox.Text);
            StatusText.Text = "Đã sao chép toàn bộ Prompt AST Context vào Clipboard!";
        }
    }

    private void SavePresetBtn_Click(object sender, RoutedEventArgs e)
    {
        string path = RepoPathBox.Text.Trim();
        if (string.IsNullOrWhiteSpace(path)) return;

        string name = System.IO.Path.GetFileName(path.TrimEnd('\\', '/'));
        var mode = ModeCombo.SelectedItem is PackingMode m ? m : PackingMode.SignaturesOnly;
        var preset = new ProjectPreset(name, path, (int)BudgetSlider.Value, mode, FocusQueryBox.Text);

        _presets.RemoveAll(p => string.Equals(p.Name, name, StringComparison.OrdinalIgnoreCase));
        _presets.Add(preset);
        RepoContextPacker.SavePresets(_presetFilePath, _presets);
        LoadPresetsUi();
        StatusText.Text = $"Đã lưu Preset [{name}].";
    }

    private void PresetCombo_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (PresetCombo.SelectedItem is ProjectPreset preset)
        {
            RepoPathBox.Text = preset.RootPath;
            BudgetSlider.Value = preset.TokenBudget;
            ModeCombo.SelectedItem = preset.Mode;
            FocusQueryBox.Text = preset.FocusQuery ?? string.Empty;
        }
    }

    private void RunPacking()
    {
        try
        {
            var mode = ModeCombo.SelectedItem is PackingMode m ? m : PackingMode.SignaturesOnly;
            var summary = _packer.PackRepository(new PackOptions(
                RepoPathBox.Text.Trim(),
                (int)BudgetSlider.Value,
                mode,
                FocusQueryBox.Text));

            FileListBox.ItemsSource = summary.Files;
            OutputBox.Text = summary.PromptMarkdown;
            StatusText.Text = $"Quét {summary.TotalFilesScanned} file • Đóng gói {summary.IncludedFiles} file • Ước tính {summary.EstimatedTokens}/{summary.TokenBudget} tokens.";
        }
        catch (Exception ex)
        {
            StatusText.Text = $"Lỗi: {ex.Message}";
        }
    }

    private void LoadPresetsUi()
    {
        _presets = RepoContextPacker.LoadPresets(_presetFilePath);
        PresetCombo.ItemsSource = null;
        PresetCombo.ItemsSource = _presets;
        PresetCombo.DisplayMemberPath = "Name";
    }
}
