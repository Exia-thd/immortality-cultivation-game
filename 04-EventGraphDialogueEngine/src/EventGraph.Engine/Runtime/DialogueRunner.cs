using System.Globalization;
using System.Text.Json;
using EventGraph.Engine.Models;

namespace EventGraph.Engine.Runtime;

public sealed class GameStateBlackboard
{
    public HashSet<string> Flags { get; } = new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<string, double> Numbers { get; } = new(StringComparer.OrdinalIgnoreCase);
    public Dictionary<string, QuestStatus> Quests { get; } = new(StringComparer.OrdinalIgnoreCase);

    public bool Evaluate(ConditionRule rule)
    {
        return rule.Operator switch
        {
            ConditionOperator.HasFlag => Flags.Contains(rule.Key),
            ConditionOperator.Equals => CompareNumberOrFlag(rule.Key, rule.ExpectedValue) == 0,
            ConditionOperator.NotEquals => CompareNumberOrFlag(rule.Key, rule.ExpectedValue) != 0,
            ConditionOperator.GreaterOrEqual => GetNumber(rule.Key) >= ParseDouble(rule.ExpectedValue),
            ConditionOperator.LessOrEqual => GetNumber(rule.Key) <= ParseDouble(rule.ExpectedValue),
            _ => false
        };
    }

    public void Apply(StateAction action)
    {
        switch (action.ActionType)
        {
            case StateActionType.SetFlag:
                Flags.Add(action.Key);
                break;
            case StateActionType.ClearFlag:
                Flags.Remove(action.Key);
                break;
            case StateActionType.SetNumber:
                Numbers[action.Key] = ParseDouble(action.Value);
                break;
            case StateActionType.AddNumber:
                Numbers[action.Key] = GetNumber(action.Key) + ParseDouble(action.Value);
                break;
            case StateActionType.StartQuest:
                Quests[action.Key] = QuestStatus.Active;
                break;
            case StateActionType.CompleteQuest:
                Quests[action.Key] = QuestStatus.Completed;
                break;
            case StateActionType.FailQuest:
                Quests[action.Key] = QuestStatus.Failed;
                break;
        }
    }

    public double GetNumber(string key) => Numbers.TryGetValue(key, out var val) ? val : 0;

    public QuestStatus GetQuestStatus(string questId) =>
        Quests.TryGetValue(questId, out var status) ? status : QuestStatus.NotStarted;

    private int CompareNumberOrFlag(string key, string expected)
    {
        if (bool.TryParse(expected, out bool b))
        {
            return Flags.Contains(key).CompareTo(b);
        }
        return GetNumber(key).CompareTo(ParseDouble(expected));
    }

    private static double ParseDouble(string text) =>
        double.TryParse(text, CultureInfo.InvariantCulture, out double v) ? v : 0;
}

public sealed class LocalizationService
{
    private readonly DialogueGraph _graph;

    public LocalizationService(DialogueGraph graph)
    {
        _graph = graph;
    }

    public string Resolve(string key, string locale)
    {
        if (string.IsNullOrWhiteSpace(key)) return string.Empty;

        if (_graph.Localization.TryGetValue(locale, out var table) && table.TryGetValue(key, out var text))
        {
            return text;
        }

        if (_graph.Localization.TryGetValue("en", out var fallback) && fallback.TryGetValue(key, out var fbText))
        {
            return fbText;
        }

        return key;
    }
}

/// <summary>
/// Pure C# runtime runner for branching dialogue, conditions, quests, and save/load serialization.
/// </summary>
public sealed class DialogueRunner
{
    private const int MaxAutoAdvanceHops = 32;
    private readonly DialogueGraph _graph;
    private readonly Dictionary<string, DialogueNode> _nodeMap;
    private readonly LocalizationService _loc;

    public GameStateBlackboard State { get; } = new();
    public string Locale { get; set; } = "vi";
    public DialogueNode? CurrentNode { get; private set; }
    public bool IsFinished => CurrentNode is null || CurrentNode.Type == DialogueNodeType.End;

    public event Action<StateAction>? OnActionExecuted;

    public DialogueRunner(DialogueGraph graph)
    {
        _graph = graph ?? throw new ArgumentNullException(nameof(graph));
        _nodeMap = graph.Nodes.ToDictionary(n => n.Id);
        _loc = new LocalizationService(graph);
    }

    public void Start()
    {
        if (_nodeMap.TryGetValue(_graph.EntryNodeId, out var entry))
        {
            MoveToNode(entry);
        }
    }

    public string GetSpeakerText() => CurrentNode is null ? string.Empty : _loc.Resolve(CurrentNode.SpeakerKey, Locale);

    public string GetBodyText() => CurrentNode is null ? string.Empty : _loc.Resolve(CurrentNode.TextKey, Locale);

    public IReadOnlyList<(string Id, string Text, string? TargetNodeId)> GetAvailableChoices()
    {
        if (CurrentNode is null) return [];
        return CurrentNode.Choices
            .Where(c => c.Conditions.All(State.Evaluate))
            .Select(c => (c.Id, _loc.Resolve(c.TextKey, Locale), c.TargetNodeId))
            .ToList();
    }

    public bool Advance()
    {
        if (CurrentNode is null || CurrentNode.Type is DialogueNodeType.Choice or DialogueNodeType.End)
        {
            return false;
        }

        if (CurrentNode.NextNodeId is not null && _nodeMap.TryGetValue(CurrentNode.NextNodeId, out var next))
        {
            MoveToNode(next);
            return true;
        }

        CurrentNode = null;
        return false;
    }

    public bool SelectChoice(string choiceId)
    {
        if (CurrentNode is null || CurrentNode.Type != DialogueNodeType.Choice) return false;

        var choice = CurrentNode.Choices.FirstOrDefault(c => c.Id == choiceId && c.Conditions.All(State.Evaluate));
        if (choice?.TargetNodeId is null || !_nodeMap.TryGetValue(choice.TargetNodeId, out var target))
        {
            return false;
        }

        MoveToNode(target);
        return true;
    }

    public string SaveSnapshotJson()
    {
        var snap = new RuntimeSnapshot
        {
            ActiveGraphId = _graph.GraphId,
            CurrentNodeId = CurrentNode?.Id,
            Locale = Locale,
            Flags = [.. State.Flags],
            Numbers = new Dictionary<string, double>(State.Numbers),
            Quests = new Dictionary<string, QuestStatus>(State.Quests)
        };
        return JsonSerializer.Serialize(snap, new JsonSerializerOptions { WriteIndented = true });
    }

    public void LoadSnapshotJson(string json)
    {
        var snap = JsonSerializer.Deserialize<RuntimeSnapshot>(json)
            ?? throw new InvalidOperationException("Invalid snapshot JSON.");

        Locale = snap.Locale;
        State.Flags.Clear();
        foreach (var f in snap.Flags) State.Flags.Add(f);

        State.Numbers.Clear();
        foreach (var (k, v) in snap.Numbers) State.Numbers[k] = v;

        State.Quests.Clear();
        foreach (var (k, v) in snap.Quests) State.Quests[k] = v;

        CurrentNode = snap.CurrentNodeId is not null && _nodeMap.TryGetValue(snap.CurrentNodeId, out var n) ? n : null;
    }

    public string ExportGraphJson() =>
        JsonSerializer.Serialize(_graph, new JsonSerializerOptions { WriteIndented = true });

    public static DialogueGraph ImportGraphJson(string json) =>
        JsonSerializer.Deserialize<DialogueGraph>(json) ?? throw new InvalidOperationException("Invalid DialogueGraph JSON.");

    private void MoveToNode(DialogueNode node)
    {
        var current = node;
        for (int hop = 0; hop < MaxAutoAdvanceHops; hop++)
        {
            CurrentNode = current;

            if (current.Type == DialogueNodeType.Start && current.NextNodeId is not null && _nodeMap.TryGetValue(current.NextNodeId, out var afterStart))
            {
                current = afterStart;
                continue;
            }

            if (current.Type == DialogueNodeType.EventAction)
            {
                foreach (var act in current.Actions)
                {
                    State.Apply(act);
                    OnActionExecuted?.Invoke(act);
                }

                if (current.NextNodeId is not null && _nodeMap.TryGetValue(current.NextNodeId, out var next))
                {
                    current = next;
                    continue;
                }
                break;
            }

            if (current.Type == DialogueNodeType.ConditionBranch)
            {
                bool passed = current.Conditions.All(State.Evaluate);
                string? branchId = passed ? current.TrueNodeId : current.FalseNodeId;
                if (branchId is not null && _nodeMap.TryGetValue(branchId, out var branchNode))
                {
                    current = branchNode;
                    continue;
                }
                break;
            }

            break;
        }
    }

    public static DialogueGraph CreateSampleQuestGraph()
    {
        return new DialogueGraph
        {
            GraphId = "quest-ancient-ruins",
            Title = "Nhiệm Vụ Cổ Tích Di Tích",
            EntryNodeId = "n-start",
            Nodes =
            [
                new() { Id = "n-start", Type = DialogueNodeType.Start, X = 40, Y = 170, NextNodeId = "n-greet" },
                new() { Id = "n-greet", Type = DialogueNodeType.Speech, SpeakerKey = "npc.elder", TextKey = "dlg.elder.intro", X = 180, Y = 170, NextNodeId = "n-choice" },
                new()
                {
                    Id = "n-choice",
                    Type = DialogueNodeType.Choice,
                    SpeakerKey = "npc.elder",
                    TextKey = "dlg.elder.ask",
                    X = 340,
                    Y = 170,
                    Choices =
                    [
                        new() { Id = "c-accept", TextKey = "choice.accept", TargetNodeId = "n-start-quest" },
                        new() { Id = "c-bribe", TextKey = "choice.vip", TargetNodeId = "n-vip-branch", Conditions = [new("reputation", ConditionOperator.GreaterOrEqual, "10")] },
                        new() { Id = "c-decline", TextKey = "choice.decline", TargetNodeId = "n-end" }
                    ]
                },
                new()
                {
                    Id = "n-start-quest",
                    Type = DialogueNodeType.EventAction,
                    X = 520,
                    Y = 90,
                    Actions = [new(StateActionType.StartQuest, "q_ruins"), new(StateActionType.SetFlag, "accepted_elder")],
                    NextNodeId = "n-accepted-speech"
                },
                new() { Id = "n-accepted-speech", Type = DialogueNodeType.Speech, SpeakerKey = "npc.elder", TextKey = "dlg.elder.accepted", X = 680, Y = 90, NextNodeId = "n-end" },
                new()
                {
                    Id = "n-vip-branch",
                    Type = DialogueNodeType.EventAction,
                    X = 520,
                    Y = 230,
                    Actions = [new(StateActionType.CompleteQuest, "q_ruins"), new(StateActionType.AddNumber, "gold", "250")],
                    NextNodeId = "n-vip-speech"
                },
                new() { Id = "n-vip-speech", Type = DialogueNodeType.Speech, SpeakerKey = "npc.elder", TextKey = "dlg.elder.vip", X = 680, Y = 230, NextNodeId = "n-end" },
                new() { Id = "n-end", Type = DialogueNodeType.End, SpeakerKey = "system", TextKey = "dlg.end", X = 840, Y = 170 }
            ],
            Localization = new(StringComparer.OrdinalIgnoreCase)
            {
                ["vi"] = new()
                {
                    ["npc.elder"] = "Trưởng Lão Làng Cổ",
                    ["system"] = "Hệ Thống",
                    ["dlg.elder.intro"] = "Chào lữ khách! Di tích phía Bắc đang phát ra luồng hắc khí kỳ lạ.",
                    ["dlg.elder.ask"] = "Ngươi có sẵn lòng điều tra giúp bản làng không?",
                    ["choice.accept"] = "Nhận nhiệm vụ điều tra di tích",
                    ["choice.vip"] = "[Danh Vọng >= 10] Đã xử lý xong rồi, nhận thưởng ngay!",
                    ["choice.decline"] = "Từ chối khéo và rời đi",
                    ["dlg.elder.accepted"] = "Tuyệt vời! Hãy cẩn trọng với cơ quan cổ đại bên trong.",
                    ["dlg.elder.vip"] = "Quả nhiên là anh hùng cái thế! Xin nhận 250 Vàng thù lao.",
                    ["dlg.end"] = "Cuộc hội thoại kết thúc."
                },
                ["en"] = new()
                {
                    ["npc.elder"] = "Village Elder",
                    ["system"] = "System",
                    ["dlg.elder.intro"] = "Greetings traveler! Dark aura is leaking from the northern ruins.",
                    ["dlg.elder.ask"] = "Will you investigate the ruins for our village?",
                    ["choice.accept"] = "Accept the ruins investigation quest",
                    ["choice.vip"] = "[Reputation >= 10] Already cleared it, claim reward!",
                    ["choice.decline"] = "Politely decline",
                    ["dlg.elder.accepted"] = "Wonderful! Beware of ancient traps inside.",
                    ["dlg.elder.vip"] = "A true hero! Please take 250 Gold as your reward.",
                    ["dlg.end"] = "Dialogue ended."
                }
            }
        };
    }
}
