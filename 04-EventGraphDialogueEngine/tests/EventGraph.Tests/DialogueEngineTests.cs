using EventGraph.Engine.Models;
using EventGraph.Engine.Runtime;

namespace EventGraph.Tests;

public sealed class DialogueEngineTests
{
    [Fact]
    public void QuestDialogue_AcceptChoice_StartsQuestAndSetsFlag()
    {
        var graph = DialogueRunner.CreateSampleQuestGraph();
        var runner = new DialogueRunner(graph) { Locale = "vi" };
        runner.Start();

        Assert.Equal("n-greet", runner.CurrentNode?.Id);
        runner.Advance();
        Assert.Equal("n-choice", runner.CurrentNode?.Id);

        // Reputation is 0 so VIP choice is hidden
        Assert.Equal(2, runner.GetAvailableChoices().Count);

        runner.SelectChoice("c-accept");

        Assert.Equal(QuestStatus.Active, runner.State.GetQuestStatus("q_ruins"));
        Assert.Contains("accepted_elder", runner.State.Flags);
    }

    [Fact]
    public void ConditionGate_UnlocksVipChoiceAndCompletesQuest()
    {
        var graph = DialogueRunner.CreateSampleQuestGraph();
        var runner = new DialogueRunner(graph) { Locale = "en" };
        runner.State.Numbers["reputation"] = 12;
        runner.Start();
        runner.Advance();

        var choices = runner.GetAvailableChoices();
        Assert.Equal(3, choices.Count);

        runner.SelectChoice("c-bribe");

        Assert.Equal(QuestStatus.Completed, runner.State.GetQuestStatus("q_ruins"));
        Assert.Equal(250, runner.State.GetNumber("gold"));
        Assert.Contains("250 Gold", runner.GetBodyText());
    }

    [Fact]
    public void SaveAndLoadSnapshot_RoundtripsStateAndCurrentNode()
    {
        var graph = DialogueRunner.CreateSampleQuestGraph();
        var runner1 = new DialogueRunner(graph) { Locale = "en" };
        runner1.Start();
        runner1.Advance();
        runner1.SelectChoice("c-accept");

        string saveJson = runner1.SaveSnapshotJson();

        var runner2 = new DialogueRunner(graph);
        runner2.LoadSnapshotJson(saveJson);

        Assert.Equal("en", runner2.Locale);
        Assert.Equal("n-accepted-speech", runner2.CurrentNode?.Id);
        Assert.Equal(QuestStatus.Active, runner2.State.GetQuestStatus("q_ruins"));
        Assert.Contains("accepted_elder", runner2.State.Flags);
    }
}
