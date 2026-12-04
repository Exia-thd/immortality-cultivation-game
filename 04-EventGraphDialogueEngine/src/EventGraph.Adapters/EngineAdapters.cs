using EventGraph.Engine.Models;
using EventGraph.Engine.Runtime;

namespace EventGraph.Adapters;

/// <summary>
/// Reference adapter for Unity C# projects (wrap inside a MonoBehaviour controller).
/// </summary>
public sealed class UnityDialogueBridge
{
    private readonly DialogueRunner _runner;

    public UnityDialogueBridge(string graphJson)
    {
        var graph = DialogueRunner.ImportGraphJson(graphJson);
        _runner = new DialogueRunner(graph);
    }

    public void BeginConversation(string locale = "en")
    {
        _runner.Locale = locale;
        _runner.Start();
    }

    public (string Speaker, string Body, IReadOnlyList<(string Id, string Text)> Choices, bool Finished) GetViewState()
    {
        var choices = _runner.GetAvailableChoices()
            .Select(c => (c.Id, c.Text))
            .ToList();
        return (_runner.GetSpeakerText(), _runner.GetBodyText(), choices, _runner.IsFinished);
    }

    public void ContinueOrChoose(string? choiceId = null)
    {
        if (choiceId is not null)
        {
            _runner.SelectChoice(choiceId);
        }
        else
        {
            _runner.Advance();
        }
    }

    public string SaveGameJson() => _runner.SaveSnapshotJson();
    public void LoadGameJson(string json) => _runner.LoadSnapshotJson(json);
}

/// <summary>
/// Reference adapter for Godot 4 C# projects (attach to a Node and emit signals on events).
/// </summary>
public sealed class GodotDialogueBridge
{
    private readonly DialogueRunner _runner;

    public event Action<string, string>? QuestChanged;

    public GodotDialogueBridge(DialogueGraph graph)
    {
        _runner = new DialogueRunner(graph);
        _runner.OnActionExecuted += act =>
        {
            if (act.ActionType is StateActionType.StartQuest or StateActionType.CompleteQuest or StateActionType.FailQuest)
            {
                QuestChanged?.Invoke(act.Key, act.ActionType.ToString());
            }
        };
    }

    public DialogueRunner Runner => _runner;
}
