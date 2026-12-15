using System.Text.Json.Nodes;
using System.Security.Cryptography;
using ScenarioKernel.Bootstrap;
using ScenarioKernel.Adapters.Graph;

var root = Path.Combine(Path.GetTempPath(), "sfx-vault-locator-repro-" + Guid.NewGuid());
Directory.CreateDirectory(root);
// Two absolute fixture paths model one declared locator and its host binding.
// No environment, live vault, real credential or OS keyring is touched.
var declared = Path.Combine(root, "declared");
var target = Path.Combine(root, "host");
var mappings = new Dictionary<string, string> { [declared] = target };
var handle = new JsonObject { ["vaultId"] = "fixture-vault", ["keyVersion"] = 1,
    ["keyBytes"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) };
var effects = new GovernedEffectContext { SecretVaultKeyHandle = handle };
effects.ApplyVaultCredential = (config, input) => CredentialStore.InvokeSecretVault(
    CredentialRealization.ResolveCredentialVaultLocators(config, mappings), input, effects);
var execution = new GraphExecutionContext("fixture", "cell:fixture", "execution", "root", null, null, null, null);
var dispatch = MechanicRegistry.CreateEffectDispatcher(args.Single(), effects);
var store = new JsonObject { ["operation"] = "store", ["storeLocator"] = declared,
    ["allowedReferenceNames"] = new JsonArray("FIXTURE_REFERENCE"), ["maximumSecretBytes"] = 4096 };
var bind = new JsonObject { ["credentialAuthorities"] = new JsonArray(new JsonObject {
    ["referenceName"] = "FIXTURE_REFERENCE", ["source"] = "vault", ["storeLocator"] = declared,
    ["requestingCapabilityIds"] = new JsonArray("fixture-consumer"),
    ["endpointAuthorityDigests"] = new JsonArray("fixture-digest"),
    ["effectScopes"] = new JsonArray("fixture-scope"),
    ["injectionRule"] = new JsonObject { ["id"] = "fixture-rule", ["headerName"] = "User-Agent" }
}) };
var request = new JsonObject { ["referenceName"] = "FIXTURE_REFERENCE", ["secret"] = "fixture-value" };
var binding = new JsonObject { ["credentialReference"] = "FIXTURE_REFERENCE", ["invocationIdentity"] = "fixture-invocation",
    ["requestingCapabilityId"] = "fixture-consumer", ["endpointAuthorityDigest"] = "fixture-digest", ["effectScope"] = "fixture-scope" };
var receipt = await dispatch("sda-credential-vault-port.v1", store, request, execution, null, default);
var before = await dispatch("sda-external-credential-reference-binding-port.v1", bind, binding, execution, null, default);
var targetBefore = File.Exists(Path.Combine(target, "vault.json"));
var corrected = await dispatch("sda-credential-vault-port.v1",
    CredentialRealization.ResolveCredentialVaultLocators(store, mappings), request, execution, null, default);
var after = await dispatch("sda-external-credential-reference-binding-port.v1", bind, binding, execution, null, default);
Console.WriteLine(new JsonObject {
    ["storeDisposition"] = receipt?["disposition"]?.DeepClone(),
    ["consumerBefore"] = before?["disposition"]?.DeepClone(),
    ["consumerDetail"] = before?["detail"]?.DeepClone(),
    ["declaredPathWritten"] = File.Exists(Path.Combine(declared, "vault.json")),
    ["hostPathWrittenBeforeCorrection"] = targetBefore,
    ["resolvedStoreDisposition"] = corrected?["disposition"]?.DeepClone(),
    ["consumerAfterResolvedStore"] = after?["disposition"]?.DeepClone(),
    ["declaredConfigurationUnchanged"] = store["storeLocator"]?.GetValue<string>() == declared
}.ToJsonString());
// Delete only the freshly created fixture root after checking its ancestry.
if (Path.GetDirectoryName(root) != Path.TrimEndingDirectorySeparator(Path.GetTempPath()))
    throw new Exception("FIXTURE_CLEANUP_PATH_INVALID");
Directory.Delete(root, recursive: true);
if (receipt?["disposition"]?.GetValue<string>() != "CREDENTIAL_STORED"
    || before?["disposition"]?.GetValue<string>() != "CREDENTIAL_NOT_AVAILABLE"
    || targetBefore || after?["disposition"]?.GetValue<string>() != "BOUND")
    throw new Exception("REPRO_EXPECTATION_FAILED");

