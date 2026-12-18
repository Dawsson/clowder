package httpapi

import (
	"context"
	"errors"
	"fmt"
	"io"
	"strings"

	"github.com/compose-spec/compose-go/v2/cli"
	"github.com/compose-spec/compose-go/v2/interpolation"
	"github.com/compose-spec/compose-go/v2/types"
	"github.com/psviderski/uncloud/pkg/client/compose"
	"go.yaml.in/yaml/v3"
)

// loadComposeContent loads a user Compose file without access to the sidecar's environment,
// files or commands, which Uncloud's loader would otherwise give it.
func loadComposeContent(ctx context.Context, content string, profiles []string) (*types.Project, error) {
	if err := checkComposeSources(content); err != nil {
		return nil, err
	}
	// Runs after Uncloud's WithOsEnv, so `${VAR}`, bare `environment: [VAR]` entries and
	// secret/config `environment` sources can't read SIDECAR_TOKEN.
	withoutOSEnvironment := func(options *cli.ProjectOptions) error {
		options.Environment = types.Mapping{}
		return nil
	}
	return compose.LoadProjectFromContent(ctx, content, withoutOSEnvironment, cli.WithDefaultProfiles(profiles...))
}

// checkComposeSources rejects Compose fields that make the loader read the sidecar's files or run
// commands on it. Clowder inlines Git config files as `content`, so only inline sources are allowed.
func checkComposeSources(content string) error {
	decoder := yaml.NewDecoder(strings.NewReader(content))
	for {
		var document map[string]any
		err := decoder.Decode(&document)
		if errors.Is(err, io.EOF) {
			return nil
		}
		if err != nil {
			return err
		}
		// Check values as the loader sees them: anchors merged, variables substituted (with no environment).
		document, err = interpolation.Interpolate(document, interpolation.Options{
			LookupValue: func(string) (string, bool) { return "", false },
		})
		if err != nil {
			return err
		}
		if err := checkDocumentSources(document); err != nil {
			return err
		}
	}
}

func checkDocumentSources(document map[string]any) error {
	if _, ok := document["include"]; ok {
		return errors.New("include is not supported")
	}
	for name, secret := range mapOf(document["secrets"]) {
		for _, key := range []string{"file", "environment", "driver", "x-command"} {
			if _, ok := mapOf(secret)[key]; ok {
				return fmt.Errorf("secret '%s': '%s' is not supported, use 'content'", name, key)
			}
		}
	}
	for name, config := range mapOf(document["configs"]) {
		for _, key := range []string{"file", "environment"} {
			if _, ok := mapOf(config)[key]; ok {
				return fmt.Errorf("config '%s': '%s' is not supported, use 'content'", name, key)
			}
		}
	}
	for name, value := range mapOf(document["services"]) {
		service := mapOf(value)
		for _, key := range []string{"env_file", "label_file"} {
			if _, ok := service[key]; ok {
				return fmt.Errorf("service '%s': '%s' is not supported", name, key)
			}
		}
		if _, ok := mapOf(service["extends"])["file"]; ok {
			return fmt.Errorf("service '%s': 'extends.file' is not supported", name)
		}
		caddy := service["x-caddy"]
		if config, ok := mapOf(caddy)["config"]; ok {
			caddy = config
		}
		// Uncloud reads a single-line x-caddy as a file path.
		text, _ := caddy.(string)
		if text = strings.TrimSpace(text); text != "" && !strings.Contains(text, "\n") {
			return fmt.Errorf("service '%s': x-caddy must be an inline multi-line Caddyfile", name)
		}
	}
	return nil
}

func mapOf(value any) map[string]any {
	m, _ := value.(map[string]any)
	return m
}
