package pe.chaka;

import com.fasterxml.jackson.databind.node.ObjectNode;

public interface AiGateway {
  ObjectNode respond(String text, String posture);
}
