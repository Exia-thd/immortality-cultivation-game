namespace EventGraph.Engine.Models;

public enum DialogueNodeType
{
    Start,
    Speech,
    Choice,
    ConditionBranch,
    EventAction,
    End
}

public enum ConditionOperator
{
    Equals,
    NotEquals,
    GreaterOrEqual,
    LessOrEqual,
    HasFlag
}

public enum StateActionType
{
    SetFlag,
    ClearFlag,
    SetNumber,
    AddNumber,
    StartQuest,
    CompleteQuest,
    FailQuest
}

public enum QuestStatus
{
    NotStarted,
    Active,
    Completed,
    Failed
}

public sealed record ConditionRule(
    string Key,
    ConditionOperator Operator,
    string ExpectedValue);

public sealed record StateAction(
    StateActionType ActionType,
    string Key,
    string Value = "");

public sealed class DialogueChoice
{
    public required string Id { get; init; }
    public required string TextKey { get; set; }
    public string? TargetNodeId { get; set; }
    public List<ConditionRule> Conditions { get; init; } = [];
}

public sealed class DialogueNode
{
    public required string Id { get; init; }
    public DialogueNodeType Type { get; set; }
    public string SpeakerKey { get; set; } = string.Empty;
    public string TextKey { get; set; } = string.Empty;
    public double X { get; set; }
    public double Y { get; set; }
    public string? NextNodeId { get; set; }
    public string? TrueNodeId { get; set; }
    public string? FalseNodeId { get; set; }
    public List<DialogueChoice> Choices { get; init; } = [];
    public List<ConditionRule> Conditions { get; init; } = [];
    public List<StateAction> Actions { get; init; } = [];
}

public sealed class DialogueGraph
{
    public required string GraphId { get; init; }
    public string Title { get; set; } = "Untitled Graph";
    public string EntryNodeId { get; set; } = string.Empty;
    public List<DialogueNode> Nodes { get; init; } = [];
    public Dictionary<string, Dictionary<string, string>> Localization { get; init; } = new(StringComparer.OrdinalIgnoreCase);
}

public sealed class RuntimeSnapshot
{
    public string ActiveGraphId { get; set; } = string.Empty;
    public string? CurrentNodeId { get; set; }
    public string Locale { get; set; } = "vi";
    public HashSet<string> Flags { get; set; } = [];
    public Dictionary<string, double> Numbers { get; set; } = [];
    public Dictionary<string, QuestStatus> Quests { get; set; } = [];
}
