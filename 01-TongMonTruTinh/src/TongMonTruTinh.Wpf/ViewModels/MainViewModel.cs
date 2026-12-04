using System.Collections.ObjectModel;
using System.ComponentModel;
using System.Runtime.CompilerServices;
using System.Windows;
using System.Windows.Input;
using TongMonTruTinh.Core.Engine;
using TongMonTruTinh.Core.Models;

namespace TongMonTruTinh.Wpf.ViewModels;

public sealed class MainViewModel : INotifyPropertyChanged
{
    private readonly SectGameEngine _engine = new();
    private Disciple? _selectedDisciple;
    private CultivationMethod? _selectedMethod;
    private SectItem? _selectedTrainingItem;
    private SectItem? _selectedCardItem;
    private string _statusMessage = "Phân bổ đệ tử rồi nhấn [Bắt Đầu Tháng Mới] để rút thẻ sự kiện.";

    public MainViewModel()
    {
        BeginTurnCommand = new RelayCommand(_ => ExecuteBeginTurn(), _ => _engine.Phase == TurnPhase.MonthlyAllocation);
        ChooseLeftCommand = new RelayCommand(_ => ExecuteCardChoice(CardChoiceSide.Left), _ => _engine.Phase == TurnPhase.EventCardDecision);
        ChooseRightCommand = new RelayCommand(_ => ExecuteCardChoice(CardChoiceSide.Right), _ => _engine.Phase == TurnPhase.EventCardDecision);
        ApplySynergyCommand = new RelayCommand(_ => ExecuteApplySynergy(), _ => SelectedDisciple is not null);
        BreakthroughCommand = new RelayCommand(_ => ExecuteBreakthrough(), _ => SelectedDisciple is not null);
        NewGameCommand = new RelayCommand(_ => ExecuteNewGame());
        ExportSaveCommand = new RelayCommand(_ =>
        {
            Clipboard.SetText(_engine.ExportSaveJson());
            StatusMessage = "Đã sao chép dữ liệu Save JSON vào Clipboard!";
        });

        RefreshCollections();
    }

    public event PropertyChangedEventHandler? PropertyChanged;

    public SectStats Stats => _engine.Stats;
    public EventCard? CurrentCard => _engine.CurrentCard;
    public ExpeditionResult? LastExpedition => _engine.LastExpedition;
    public string PhaseLabel => _engine.Phase.ToString();

    public ObservableCollection<Disciple> Disciples { get; } = [];
    public ObservableCollection<CultivationMethod> Methods { get; } = [];
    public ObservableCollection<SectItem> AvailableItems { get; } = [];
    public ObservableCollection<string> Chronicle { get; } = [];
    public Array Assignments => Enum.GetValues<DiscipleAssignment>();

    public Disciple? SelectedDisciple
    {
        get => _selectedDisciple;
        set { _selectedDisciple = value; OnPropertyChanged(); }
    }

    public CultivationMethod? SelectedMethod
    {
        get => _selectedMethod;
        set { _selectedMethod = value; OnPropertyChanged(); }
    }

    public SectItem? SelectedTrainingItem
    {
        get => _selectedTrainingItem;
        set { _selectedTrainingItem = value; OnPropertyChanged(); }
    }

    public SectItem? SelectedCardItem
    {
        get => _selectedCardItem;
        set { _selectedCardItem = value; OnPropertyChanged(); }
    }

    public string StatusMessage
    {
        get => _statusMessage;
        set { _statusMessage = value; OnPropertyChanged(); }
    }

    public ICommand BeginTurnCommand { get; }
    public ICommand ChooseLeftCommand { get; }
    public ICommand ChooseRightCommand { get; }
    public ICommand ApplySynergyCommand { get; }
    public ICommand BreakthroughCommand { get; }
    public ICommand NewGameCommand { get; }
    public ICommand ExportSaveCommand { get; }

    private void ExecuteBeginTurn()
    {
        StatusMessage = _engine.BeginMonthlyTurn();
        RefreshCollections();
    }

    private void ExecuteCardChoice(CardChoiceSide side)
    {
        StatusMessage = _engine.ResolveCurrentCard(side, SelectedCardItem?.Id);
        SelectedCardItem = null;
        RefreshCollections();
    }

    private void ExecuteApplySynergy()
    {
        if (SelectedDisciple is null) return;
        var eval = _engine.ApplyTrainingCombo(SelectedDisciple.Id, SelectedMethod?.Id, SelectedTrainingItem?.Id);
        StatusMessage = $"{SelectedDisciple.Name}: {eval.SynergyLabel} (+{eval.EffectiveQiGain} Qi, +{eval.EffectivePowerGain} Power)";
        SelectedTrainingItem = null;
        RefreshCollections();
    }

    private void ExecuteBreakthrough()
    {
        if (SelectedDisciple is null) return;
        var result = _engine.TryBreakthrough(SelectedDisciple.Id);
        StatusMessage = result.Message;
        RefreshCollections();
    }

    private void ExecuteNewGame()
    {
        _engine.InitializeNewGame();
        StatusMessage = "Đã khai sơn lập phái mới!";
        RefreshCollections();
    }

    private void RefreshCollections()
    {
        var prevDiscipleId = SelectedDisciple?.Id;

        Disciples.Clear();
        foreach (var d in _engine.Disciples) Disciples.Add(d);

        Methods.Clear();
        foreach (var m in _engine.Methods) Methods.Add(m);

        AvailableItems.Clear();
        foreach (var i in _engine.Inventory.Where(x => x.Quantity > 0)) AvailableItems.Add(i);

        Chronicle.Clear();
        foreach (var c in _engine.Chronicle.Take(40)) Chronicle.Add(c);

        SelectedDisciple = Disciples.FirstOrDefault(d => d.Id == prevDiscipleId) ?? Disciples.FirstOrDefault();
        SelectedMethod ??= Methods.FirstOrDefault();

        OnPropertyChanged(nameof(Stats));
        OnPropertyChanged(nameof(CurrentCard));
        OnPropertyChanged(nameof(LastExpedition));
        OnPropertyChanged(nameof(PhaseLabel));
        CommandManager.InvalidateRequerySuggested();
    }

    private void OnPropertyChanged([CallerMemberName] string? name = null) =>
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(name));
}
